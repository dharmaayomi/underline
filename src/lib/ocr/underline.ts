import type { Worker as TesseractWorker } from 'tesseract.js';

export interface Box {
	x0: number;
	y0: number;
	x1: number;
	y1: number;
}
export interface OcrWord {
	id: number;
	text: string;
	clean: string;
	bbox: Box;
	confidence: number;
	/** 0..1, share of the word's width with a pen/pencil stroke under it */
	score: number;
	/** true when one continuous stroke runs from the previous word into this one (idiom / phrase) */
	joinPrev: boolean;
	/** short function words ("the", "and") are never auto-picked on their own */
	minor: boolean;
	line: number;
	sentence: string;
}
export interface OcrResult {
	words: OcrWord[];
	width: number;
	height: number;
	text: string;
}

interface TWord {
	text: string;
	confidence: number;
	bbox: Box;
}
interface TLine {
	text: string;
	words: TWord[];
	bbox?: Box;
	baseline?: Box & { has_baseline?: boolean };
}
interface TPage {
	text?: string;
	confidence?: number;
	blocks?: { paragraphs: { lines: TLine[] }[] }[] | null;
}

type Progress = (label: string, progress: number) => void;

let workerPromise: Promise<TesseractWorker> | null = null;
let progressCb: Progress | null = null;

const LABELS: Record<string, string> = {
	'loading tesseract core': 'Loading OCR engine',
	'initializing tesseract': 'Starting OCR engine',
	'loading language traineddata': 'Downloading English model',
	'initializing api': 'Warming up',
	'recognizing text': 'Reading the page'
};

function getWorker() {
	if (!workerPromise) {
		workerPromise = (async () => {
			const T = await import('tesseract.js');
			return T.createWorker('eng', 1, {
				logger: (m: { status: string; progress: number }) => progressCb?.(LABELS[m.status] ?? m.status, m.progress)
			});
		})();
	}
	return workerPromise;
}

export async function disposeWorker() {
	if (!workerPromise) return;
	const w = await workerPromise;
	workerPromise = null;
	await w.terminate();
}

export async function rotateToCanvas(file: Blob, rotation: number, maxSide = 2200): Promise<HTMLCanvasElement> {
	const bmp = await createImageBitmap(file);
	const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
	const w = Math.round(bmp.width * scale);
	const h = Math.round(bmp.height * scale);
	const swap = rotation % 180 !== 0;
	const c = document.createElement('canvas');
	c.width = swap ? h : w;
	c.height = swap ? w : h;
	const ctx = c.getContext('2d')!;
	ctx.translate(c.width / 2, c.height / 2);
	ctx.rotate((rotation * Math.PI) / 180);
	ctx.drawImage(bmp, -w / 2, -h / 2, w, h);
	bmp.close();
	return c;
}

interface Gray {
	w: number;
	h: number;
	lum: Uint8Array;
}

function toGray(canvas: HTMLCanvasElement): Gray {
	const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
	const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
	const lum = new Uint8Array(width * height);
	for (let i = 0, p = 0; i < lum.length; i++, p += 4) lum[i] = (data[p] * 299 + data[p + 1] * 587 + data[p + 2] * 114) / 1000;
	return { w: width, h: height, lum };
}

function crop(src: HTMLCanvasElement, fx: number, fy: number, fw: number, fh: number) {
	const c = document.createElement('canvas');
	c.width = Math.round(src.width * fw);
	c.height = Math.round(src.height * fh);
	c.getContext('2d')!.drawImage(src, src.width * fx, src.height * fy, c.width, c.height, 0, 0, c.width, c.height);
	return c;
}

/** Coefficient of variation of a darkness profile: text lines make the row profile "stripy". */
function stripiness(g: Gray, byRows: boolean) {
	const n = byRows ? g.h : g.w;
	const prof = new Float64Array(n);
	let mean = 0;
	for (let i = 0; i < g.lum.length; i++) mean += g.lum[i];
	mean /= g.lum.length;
	const thr = mean * 0.78;
	for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (g.lum[y * g.w + x] < thr) prof[byRows ? y : x]++;
	let s = 0;
	let tot = 0;
	for (let i = 1; i < n; i++) {
		s += Math.abs(prof[i] - prof[i - 1]);
		tot += prof[i];
	}
	return tot ? s / tot : 0;
}

/** Find the rotation (0/90/180/270) that makes the text upright. */
export async function autoOrient(file: Blob, onProgress?: Progress): Promise<number> {
	onProgress?.('Checking page orientation', 0.05);
	const small = crop(await rotateToCanvas(file, 0, 700), 0.2, 0.2, 0.6, 0.6);
	const g = toGray(small);
	const pair = stripiness(g, true) >= stripiness(g, false) ? [0, 180] : [90, 270];
	const worker = await getWorker();
	let best = pair[0];
	let bestConf = -1;
	for (const [i, rot] of pair.entries()) {
		onProgress?.('Checking page orientation', 0.3 + i * 0.35);
		const c = crop(await rotateToCanvas(file, rot, 1400), 0.25, 0.3, 0.5, 0.4);
		const { data } = await worker.recognize(c);
		const conf = (data as unknown as TPage).confidence ?? 0;
		if (conf > bestConf) {
			bestConf = conf;
			best = rot;
		}
	}
	onProgress?.('Orientation found', 1);
	return best;
}

/* ------------------------------------------------------------------ *
 * Paper background map. Phone photos have shadows and gradients, so a
 * single "paper" value per word made shaded areas look underlined
 * ("the", "and" false hits). We estimate local paper brightness on a
 * coarse grid and measure ink as (paper - pixel) instead.
 * ------------------------------------------------------------------ */
interface Bg {
	cell: number;
	gw: number;
	gh: number;
	v: Float32Array;
}

function backgroundMap(g: Gray, cell: number): Bg {
	const gw = Math.ceil(g.w / cell);
	const gh = Math.ceil(g.h / cell);
	const v = new Float32Array(gw * gh);
	const hist = new Uint32Array(256);
	for (let cy = 0; cy < gh; cy++)
		for (let cx = 0; cx < gw; cx++) {
			hist.fill(0);
			let n = 0;
			const x1 = Math.min(g.w, (cx + 1) * cell);
			const y1 = Math.min(g.h, (cy + 1) * cell);
			for (let y = cy * cell; y < y1; y += 2)
				for (let x = cx * cell; x < x1; x += 2) {
					hist[g.lum[y * g.w + x]]++;
					n++;
				}
			let acc = 0;
			let p = 255;
			for (let k = 0; k < 256; k++) {
				acc += hist[k];
				if (acc >= 0.9 * n) {
					p = k;
					break;
				}
			}
			v[cy * gw + cx] = p;
		}
	// 3x3 max: text-heavy cells borrow paper from neighbours
	const out = new Float32Array(v.length);
	for (let cy = 0; cy < gh; cy++)
		for (let cx = 0; cx < gw; cx++) {
			let m = 0;
			for (let dy = -1; dy <= 1; dy++)
				for (let dx = -1; dx <= 1; dx++) {
					const yy = cy + dy;
					const xx = cx + dx;
					if (yy >= 0 && yy < gh && xx >= 0 && xx < gw) m = Math.max(m, v[yy * gw + xx]);
				}
			out[cy * gw + cx] = m;
		}
	return { cell, gw, gh, v: out };
}

function paperAt(bg: Bg, x: number, y: number) {
	const fx = Math.min(bg.gw - 1, Math.max(0, x / bg.cell - 0.5));
	const fy = Math.min(bg.gh - 1, Math.max(0, y / bg.cell - 0.5));
	const x0 = Math.floor(fx);
	const y0 = Math.floor(fy);
	const x1 = Math.min(bg.gw - 1, x0 + 1);
	const y1 = Math.min(bg.gh - 1, y0 + 1);
	const tx = fx - x0;
	const ty = fy - y0;
	const a = bg.v[y0 * bg.gw + x0] * (1 - tx) + bg.v[y0 * bg.gw + x1] * tx;
	const b = bg.v[y1 * bg.gw + x0] * (1 - tx) + bg.v[y1 * bg.gw + x1] * tx;
	return a * (1 - ty) + b * ty;
}

function baselineAt(line: TLine, x: number, fallback: number) {
	const bl = line.baseline;
	if (bl && bl.x1 > bl.x0 && bl.has_baseline !== false) return bl.y0 + ((bl.y1 - bl.y0) * (x - bl.x0)) / (bl.x1 - bl.x0);
	return fallback;
}

const median = (a: number[]) => {
	if (!a.length) return 0;
	const s = [...a].sort((p, q) => p - q);
	return s[Math.floor(s.length / 2)];
};

interface LineHits {
	/** per column of the line (x - x0): true when a thin horizontal stroke sits under the text */
	cols: Uint8Array;
	x0: number;
}

/**
 * Scan the band under one text line for thin horizontal strokes.
 * - ink = paper - pixel > inkThr (works for faint pencil because inkThr is relative to text contrast)
 * - thin = vertical ink run <= maxThick, so descenders (g, p, y) and next-line ascenders are ignored
 * - a column counts only if the stroke continues for a while (minRun), so dots and letter tails don't
 */
function scanLine(g: Gray, bg: Bg, line: TLine, nextTop: number, xh: number, inkThr: number): LineHits {
	const x0 = Math.max(0, Math.min(...line.words.map((w) => w.bbox.x0)) - 2);
	const x1 = Math.min(g.w - 1, Math.max(...line.words.map((w) => w.bbox.x1)) + 2);
	const fallbackBase = median(line.words.map((w) => w.bbox.y1));
	const raw = new Uint8Array(x1 - x0 + 1);
	const maxThick = Math.max(3, Math.round(xh * 0.35));

	const ink = (x: number, y: number) => y >= 0 && y < g.h && paperAt(bg, x, y) - g.lum[y * g.w + x] > inkThr;

	for (let x = x0; x <= x1; x++) {
		const base = baselineAt(line, x, fallbackBase);
		const ys = Math.round(base + Math.max(1, xh * 0.12));
		// pencil lines wander and often touch the next line, allow a little overlap
		const ye = Math.round(Math.min(base + xh * 1.5, nextTop + xh * 0.25, g.h - 1));
		for (let y = ys; y <= ye; y++) {
			if (!ink(x, y)) continue;
			// measure vertical thickness of this ink blob
			let up = 0;
			while (up <= maxThick && ink(x, y - up - 1)) up++;
			let dn = 0;
			while (dn <= maxThick && ink(x, y + dn + 1)) dn++;
			if (up + dn + 1 <= maxThick) {
				raw[x - x0] = 1;
				break;
			}
			y += dn; // skip the rest of this thick blob
		}
	}

	// close small gaps (dashed / skipping pencil), then drop short runs (letter tails, specks)
	const gap = Math.round(xh * 0.6);
	const cols = new Uint8Array(raw.length);
	let last = -1;
	for (let i = 0; i < raw.length; i++) {
		if (!raw[i]) continue;
		if (last >= 0 && i - last <= gap) for (let k = last; k <= i; k++) cols[k] = 1;
		cols[i] = 1;
		last = i;
	}
	const minRun = Math.round(xh * 1.6);
	for (let i = 0; i < cols.length; ) {
		if (!cols[i]) {
			i++;
			continue;
		}
		let j = i;
		while (j < cols.length && cols[j]) j++;
		if (j - i < minRun) cols.fill(0, i, j);
		i = j;
	}
	return { cols, x0 };
}

const coverage = (hits: LineHits, a: number, b: number) => {
	const s = Math.max(0, Math.round(a) - hits.x0);
	const e = Math.min(hits.cols.length, Math.round(b) - hits.x0);
	if (e <= s) return 0;
	let n = 0;
	for (let i = s; i < e; i++) n += hits.cols[i];
	return n / (e - s);
};

const MINOR = new Set(
	'a an the and or but of to in on at by for with as is are was were be been it its this that these those he she they them his her their we you i my our your not no so if then than up down out off over from into'.split(' ')
);

const clean = (s: string) => s.replace(/[^A-Za-z'-]/g, '').replace(/^['-]+|['-]+$/g, '');

/** Re-read underlined words with the pencil stroke painted out: the line under a word makes Tesseract misread it ("rung" -> "ung"). */
async function rereadUnderlined(
	worker: TesseractWorker,
	canvas: HTMLCanvasElement,
	words: OcrWord[],
	threshold: number
) {
	const targets = words.filter((w) => w.score >= threshold && !w.minor).slice(0, 40);
	if (!targets.length) return;
	const c = document.createElement('canvas');
	c.width = canvas.width;
	c.height = canvas.height;
	const ctx = c.getContext('2d')!;
	ctx.drawImage(canvas, 0, 0);
	ctx.fillStyle = '#fff';
	for (const w of targets) {
		const h = w.bbox.y1 - w.bbox.y0;
		// paint a white strip just below the word box, where the stroke is
		ctx.fillRect(w.bbox.x0 - 2, w.bbox.y1 + 1, w.bbox.x1 - w.bbox.x0 + 4, Math.round(h * 0.6));
	}
	await worker.setParameters({ tessedit_pageseg_mode: '8' as never });
	try {
		for (const w of targets) {
			const pad = Math.round((w.bbox.y1 - w.bbox.y0) * 0.35);
			const rectangle = {
				left: Math.max(0, w.bbox.x0 - pad),
				top: Math.max(0, w.bbox.y0 - pad),
				width: Math.min(c.width, w.bbox.x1 + pad) - Math.max(0, w.bbox.x0 - pad),
				height: Math.min(c.height, w.bbox.y1 + Math.round(pad * 0.5)) - Math.max(0, w.bbox.y0 - pad)
			};
			const { data } = await worker.recognize(c, { rectangle });
			const t = (data.text ?? '').trim();
			const cl = clean(t);
			if (cl.length >= 2 && (data.confidence ?? 0) > w.confidence) {
				w.text = t;
				w.clean = cl;
				w.confidence = data.confidence;
			}
		}
	} finally {
		await worker.setParameters({ tessedit_pageseg_mode: '3' as never });
	}
}

export async function detectFromImage(canvas: HTMLCanvasElement, onProgress: Progress): Promise<OcrResult> {
	progressCb = onProgress;
	const worker = await getWorker();
	const { data } = await worker.recognize(canvas, {}, { blocks: true, text: true });
	progressCb = null;
	onProgress('Looking for underlines', 0.9);

	const page = data as unknown as TPage;
	const text = (page.text ?? '').replace(/-\s*\n\s*/g, '').replace(/\s*\n\s*/g, ' ');
	const sentences = text.split(/(?<=[.!?;])\s+/);
	const findSentence = (w: string) => {
		const re = new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
		return (sentences.find((s) => re.test(s)) ?? '').trim().slice(0, 280);
	};

	const lines: TLine[] = [];
	for (const block of page.blocks ?? [])
		for (const para of block.paragraphs) for (const line of para.lines) if (line.words.length) lines.push(line);
	lines.sort((a, b) => median(a.words.map((w) => w.bbox.y0)) - median(b.words.map((w) => w.bbox.y0)));

	const g = toGray(canvas);
	const heights = lines.flatMap((l) => l.words.map((w) => w.bbox.y1 - w.bbox.y0));
	const textH = Math.max(8, median(heights));
	const xh = textH * 0.55; // rough x-height
	const bg = backgroundMap(g, Math.max(16, Math.round(textH * 1.5)));

	// ink threshold relative to how dark the printed text is, so faint pencil still counts
	const contrasts: number[] = [];
	for (const l of lines)
		for (const w of l.words.slice(0, 4)) {
			const cx = Math.round((w.bbox.x0 + w.bbox.x1) / 2);
			let darkest = 255;
			for (let y = w.bbox.y0; y < w.bbox.y1; y++) darkest = Math.min(darkest, g.lum[y * g.w + cx] ?? 255);
			contrasts.push(paperAt(bg, cx, w.bbox.y0) - darkest);
		}
	const textContrast = Math.max(40, median(contrasts));
	const inkThr = Math.min(45, Math.max(9, textContrast * 0.16));

	const words: OcrWord[] = [];
	let id = 0;
	for (const [li, line] of lines.entries()) {
		const next = lines[li + 1];
		const nextTop = next ? Math.min(...next.words.map((w) => w.bbox.y0)) : g.h - 1;
		const hits = scanLine(g, bg, line, nextTop, xh, inkThr);
		let prev: OcrWord | null = null;
		for (const w of line.words) {
			const c = clean(w.text);
			if (!c || w.confidence < 20) {
				prev = null;
				continue;
			}
			const width = w.bbox.x1 - w.bbox.x0;
			const score = coverage(hits, w.bbox.x0 + width * 0.08, w.bbox.x1 - width * 0.08);
			// one continuous stroke across the space between two words = they belong together
			const joinPrev = !!prev && prev.score >= 0.4 && score >= 0.4 && coverage(hits, prev.bbox.x1, w.bbox.x0) >= 0.6;
			const ow: OcrWord = {
				id: id++,
				text: w.text,
				clean: c,
				bbox: w.bbox,
				confidence: w.confidence,
				score,
				joinPrev,
				minor: MINOR.has(c.toLowerCase()) || c.length < 3,
				line: li,
				sentence: ''
			};
			words.push(ow);
			prev = ow;
		}
	}
	// line-wrapped phrase ("rung by / rung"): last word of a line + first word of the next,
	// both underlined, and the first part ends on a small word so it can't be a phrase by itself
	for (let i = 1; i < words.length; i++) {
		const a = words[i - 1];
		const b = words[i];
		if (b.line === a.line + 1 && a.score >= 0.5 && b.score >= 0.5 && a.minor) b.joinPrev = true;
	}

	onProgress('Re-reading underlined words', 0.95);
	try {
		await rereadUnderlined(worker, canvas, words, 0.35);
	} catch (err) {
		console.warn('re-read skipped', err);
	}
	for (const w of words) {
		w.minor = MINOR.has(w.clean.toLowerCase()) || w.clean.length < 3;
		w.sentence = findSentence(w.clean);
	}
	onProgress('Done', 1);
	return { words, width: canvas.width, height: canvas.height, text };
}

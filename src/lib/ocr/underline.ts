import type { Worker as TesseractWorker } from "tesseract.js";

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
	score: number;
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
	"loading tesseract core": "Loading OCR engine",
	"initializing tesseract": "Starting OCR engine",
	"loading language traineddata": "Downloading English model",
	"initializing api": "Warming up",
	"recognizing text": "Reading the page",
};

function getWorker() {
	if (!workerPromise) {
		workerPromise = (async () => {
			const T = await import("tesseract.js");
			return T.createWorker("eng", 1, {
				logger: (m: { status: string; progress: number }) =>
					progressCb?.(LABELS[m.status] ?? m.status, m.progress),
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

export async function rotateToCanvas(
	file: Blob,
	rotation: number,
	maxSide = 2200,
): Promise<HTMLCanvasElement> {
	const bmp = await createImageBitmap(file);
	const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
	const w = Math.round(bmp.width * scale);
	const h = Math.round(bmp.height * scale);
	const swap = rotation % 180 !== 0;
	const c = document.createElement("canvas");
	c.width = swap ? h : w;
	c.height = swap ? w : h;
	const ctx = c.getContext("2d")!;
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
	const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
	const { data, width, height } = ctx.getImageData(
		0,
		0,
		canvas.width,
		canvas.height,
	);
	const lum = new Uint8Array(width * height);
	for (let i = 0, p = 0; i < lum.length; i++, p += 4) {
		lum[i] = (data[p] * 299 + data[p + 1] * 587 + data[p + 2] * 114) / 1000;
	}
	return { w: width, h: height, lum };
}

function crop(
	src: HTMLCanvasElement,
	fx: number,
	fy: number,
	fw: number,
	fh: number,
) {
	const c = document.createElement("canvas");
	c.width = Math.round(src.width * fw);
	c.height = Math.round(src.height * fh);
	c.getContext("2d")!.drawImage(
		src,
		src.width * fx,
		src.height * fy,
		c.width,
		c.height,
		0,
		0,
		c.width,
		c.height,
	);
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
	for (let y = 0; y < g.h; y++)
		for (let x = 0; x < g.w; x++)
			if (g.lum[y * g.w + x] < thr) prof[byRows ? y : x]++;
	// difference between neighbours highlights line/gap alternation
	let s = 0;
	let tot = 0;
	for (let i = 1; i < n; i++) {
		s += Math.abs(prof[i] - prof[i - 1]);
		tot += prof[i];
	}
	return tot ? s / tot : 0;
}

/** Find the rotation (0/90/180/270) that makes the text upright. */
export async function autoOrient(
	file: Blob,
	onProgress?: Progress,
): Promise<number> {
	onProgress?.("Checking page orientation", 0.05);
	const small = crop(await rotateToCanvas(file, 0, 700), 0.2, 0.2, 0.6, 0.6);
	const g = toGray(small);
	const pair =
		stripiness(g, true) >= stripiness(g, false) ? [0, 180] : [90, 270];

	const worker = await getWorker();
	let best = pair[0];
	let bestConf = -1;
	for (const [i, rot] of pair.entries()) {
		onProgress?.("Checking page orientation", 0.3 + i * 0.35);
		const c = crop(await rotateToCanvas(file, rot, 1400), 0.25, 0.3, 0.5, 0.4);
		const { data } = await worker.recognize(c);
		const conf = (data as unknown as TPage).confidence ?? 0;
		if (conf > bestConf) {
			bestConf = conf;
			best = rot;
		}
	}
	onProgress?.("Orientation found", 1);
	return best;
}

function percentiles(
	g: Gray,
	b: Box,
	lo: number,
	hi: number,
): [number, number] {
	const hist = new Uint32Array(256);
	let n = 0;
	for (let y = Math.max(0, b.y0); y < Math.min(g.h, b.y1); y++)
		for (let x = Math.max(0, b.x0); x < Math.min(g.w, b.x1); x++) {
			hist[g.lum[y * g.w + x]]++;
			n++;
		}
	const find = (q: number) => {
		let acc = 0;
		for (let v = 0; v < 256; v++) {
			acc += hist[v];
			if (acc >= q * n) return v;
		}
		return 255;
	};
	return [find(lo), find(hi)];
}

function underlineScore(g: Gray, b: Box, baseline: number): number {
	const w = b.x1 - b.x0;
	const h = b.y1 - b.y0;
	if (w < 8 || h < 6) return 0;
	const [ink, paper] = percentiles(g, b, 0.08, 0.9);
	if (paper - ink < 18) return 0;
	const thr = paper - (paper - ink) * 0.22; // faint enough to catch pencil
	const ys = Math.round(baseline + Math.max(2, h * 0.08));
	const ye = Math.min(g.h - 1, Math.round(baseline + h * 0.45));
	const win = Math.max(2, Math.round(h * 0.1)); // tolerate wobbly hand-drawn lines
	const xs = Math.round(b.x0 + w * 0.05);
	const xe = Math.round(b.x1 - w * 0.05);
	let best = 0;
	for (let y = ys; y <= ye; y++) {
		let hit = 0;
		for (let x = xs; x < xe; x++) {
			for (let k = 0; k < win; k++) {
				const yy = y + k;
				if (yy >= g.h) break;
				if (g.lum[yy * g.w + x] < thr) {
					hit++;
					break;
				}
			}
		}
		best = Math.max(best, hit / Math.max(1, xe - xs));
	}
	return best;
}

function baselineFor(line: TLine, b: Box): number {
	const bl = line.baseline;
	const h = b.y1 - b.y0;
	let y = b.y1;
	if (bl && bl.x1 > bl.x0 && bl.has_baseline !== false) {
		const cx = (b.x0 + b.x1) / 2;
		y = bl.y0 + ((bl.y1 - bl.y0) * (cx - bl.x0)) / (bl.x1 - bl.x0);
	}
	return Math.min(b.y1, Math.max(b.y0 + h * 0.5, y));
}

const clean = (s: string) =>
	s.replace(/[^A-Za-z'-]/g, "").replace(/^['-]+|['-]+$/g, "");

export async function detectFromImage(
	canvas: HTMLCanvasElement,
	onProgress: Progress,
): Promise<OcrResult> {
	progressCb = onProgress;
	const worker = await getWorker();
	const { data } = await worker.recognize(
		canvas,
		{},
		{ blocks: true, text: true },
	);
	progressCb = null;
	onProgress("Looking for underlines", 0.95);

	const page = data as unknown as TPage;
	const text = (page.text ?? "")
		.replace(/-\s*\n\s*/g, "")
		.replace(/\s*\n\s*/g, " ");
	const sentences = text.split(/(?<=[.!?;])\s+/);
	const findSentence = (w: string) => {
		const re = new RegExp(
			`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
			"i",
		);
		return (sentences.find((s) => re.test(s)) ?? "").trim().slice(0, 280);
	};

	const g = toGray(canvas);
	const words: OcrWord[] = [];
	let id = 0;
	for (const block of page.blocks ?? [])
		for (const para of block.paragraphs)
			for (const line of para.lines)
				for (const w of line.words) {
					const c = clean(w.text);
					if (c.length < 3 || w.confidence < 20) continue;
					words.push({
						id: id++,
						text: w.text,
						clean: c,
						bbox: w.bbox,
						confidence: w.confidence,
						score: underlineScore(g, w.bbox, baselineFor(line, w.bbox)),
						sentence: findSentence(c),
					});
				}
	onProgress("Done", 1);
	return { words, width: canvas.width, height: canvas.height, text };
}

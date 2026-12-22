export interface Definition {
	word: string;
	definition: string;
	partOfSpeech: string | null;
	example: string | null;
	phonetic: string | null;
}

interface ApiEntry {
	word: string;
	phonetic?: string;
	phonetics?: { text?: string }[];
	meanings?: { partOfSpeech?: string; definitions?: { definition: string; example?: string }[] }[];
}

interface WiktSense {
	definition: string;
	examples?: string[];
	parsedExamples?: { example: string }[];
}
type WiktResponse = Record<string, { partOfSpeech?: string; language?: string; definitions?: WiktSense[] }[]>;

/** Base forms for ONE word: gleamed -> gleam, taverns -> tavern, wanna-bes -> wannabe. */
function wordForms(raw: string): string[] {
	const w = raw.toLowerCase().trim();
	const out = [w];
	if (w.endsWith('ies')) out.push(w.slice(0, -3) + 'y');
	if (w.endsWith('ied')) out.push(w.slice(0, -3) + 'y');
	if (w.endsWith('es')) out.push(w.slice(0, -2));
	if (w.endsWith('s') && !w.endsWith('ss')) out.push(w.slice(0, -1));
	if (w.endsWith('ed')) out.push(w.slice(0, -2), w.slice(0, -1));
	if (w.endsWith('ing')) out.push(w.slice(0, -3), w.slice(0, -3) + 'e');
	if (w.endsWith('ly')) out.push(w.slice(0, -2));
	// hyphen variants: "wanna-bes" -> "wannabes" -> "wannabe"
	if (w.includes('-')) for (const f of [...out]) out.push(f.replace(/-/g, ''));
	return [...new Set(out)].filter((x) => x.length > 1);
}

/**
 * Candidates for a word OR a phrase.
 * "boils down" -> ["boils down", "boil down"]; idioms are usually listed under the base verb.
 */
export function candidates(raw: string): string[] {
	const parts = raw.toLowerCase().replace(/\s+/g, ' ').trim().split(' ');
	if (parts.length === 1) return wordForms(parts[0]);
	const [first, ...rest] = parts;
	const tail = rest.join(' ');
	return [...new Set(wordForms(first).map((f) => `${f} ${tail}`))];
}

/* ---------- polite fetching: timeout + retry on 429/5xx + in-memory cache ---------- */
const cache = new Map<string, Definition[]>();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getJson<T>(url: string, fetchFn: typeof fetch): Promise<T | null> {
	for (let attempt = 0; attempt < 3; attempt++) {
		try {
			const res = await fetchFn(url, {
				headers: { accept: 'application/json', 'user-agent': 'Underline/1.0 (vocabulary app)' },
				signal: AbortSignal.timeout(6000)
			});
			if (res.status === 404) return null;
			if (res.status === 429 || res.status >= 500) {
				const wait = Number(res.headers.get('retry-after')) * 1000 || 500 * (attempt + 1) ** 2;
				await sleep(Math.min(wait, 4000));
				continue;
			}
			if (!res.ok) return null;
			return (await res.json()) as T;
		} catch {
			await sleep(400 * (attempt + 1));
		}
	}
	return null;
}

const stripHtml = (s: string) =>
	s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

async function fromDictionaryApi(c: string, fetchFn: typeof fetch): Promise<Definition[]> {
	const data = await getJson<ApiEntry[]>(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(c)}`, fetchFn);
	const out: Definition[] = [];
	for (const entry of data ?? [])
		for (const meaning of entry.meanings ?? [])
			for (const def of meaning.definitions ?? []) {
				if (!def.definition?.trim()) continue;
				out.push({
					word: entry.word,
					definition: def.definition.trim(),
					partOfSpeech: meaning.partOfSpeech ?? null,
					example: def.example ?? null,
					phonetic: entry.phonetic ?? entry.phonetics?.find((p) => p.text)?.text ?? null
				});
			}
	return out;
}

/** Wiktionary knows idioms and phrasal verbs ("boil down", "rung by rung") that dictionaryapi.dev doesn't. */
async function fromWiktionary(c: string, fetchFn: typeof fetch): Promise<Definition[]> {
	const title = encodeURIComponent(c.replace(/ /g, '_'));
	const data = await getJson<WiktResponse>(`https://en.wiktionary.org/api/rest_v1/page/definition/${title}`, fetchFn);
	const out: Definition[] = [];
	for (const usage of data?.en ?? [])
		for (const sense of usage.definitions ?? []) {
			const definition = stripHtml(sense.definition ?? '');
			if (!definition) continue;
			const ex = sense.parsedExamples?.[0]?.example ?? sense.examples?.[0];
			out.push({
				word: c,
				definition,
				partOfSpeech: usage.partOfSpeech?.toLowerCase() ?? null,
				example: ex ? stripHtml(ex) : null,
				phonetic: null
			});
		}
	return out;
}

export async function lookupAll(word: string, fetchFn: typeof fetch = fetch, firstOnly = false): Promise<Definition[]> {
	const key = `${firstOnly ? 1 : 0}:${word.toLowerCase().trim()}`;
	const hit = cache.get(key);
	if (hit) return hit;

	const results: Definition[] = [];
	const seen = new Set<string>();
	const push = (defs: Definition[]) => {
		for (const d of defs) {
			const k = `${d.partOfSpeech ?? ''}:${d.definition.toLowerCase()}`;
			if (seen.has(k)) continue;
			seen.add(k);
			results.push(d);
		}
	};
	const isPhrase = word.trim().includes(' ');

	for (const c of candidates(word)) {
		// phrases go to Wiktionary first, single words to dictionaryapi.dev first
		const order = isPhrase ? [fromWiktionary, fromDictionaryApi] : [fromDictionaryApi, fromWiktionary];
		for (const src of order) {
			push(await src(c, fetchFn));
			if (results.length && firstOnly) break;
		}
		if (results.length && firstOnly) break;
	}
	if (results.length) cache.set(key, results); // don't cache failures, so a retry can succeed
	return results;
}

export async function lookup(word: string, fetchFn: typeof fetch = fetch): Promise<Definition | null> {
	return (await lookupAll(word, fetchFn, true))[0] ?? null;
}

/** Run async jobs with a small concurrency limit (free dictionary APIs rate-limit bursts). */
export async function pool<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
	const out = new Array<R>(items.length);
	let next = 0;
	const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
		while (next < items.length) {
			const i = next++;
			out[i] = await fn(items[i], i);
		}
	});
	await Promise.all(workers);
	return out;
}

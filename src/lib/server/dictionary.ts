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

/** Try the word as typed, then simple base forms (gleamed -> gleam, taverns -> tavern). */
function candidates(raw: string): string[] {
	const w = raw.toLowerCase().trim();
	const out = [w];
	if (w.endsWith('ies')) out.push(w.slice(0, -3) + 'y');
	if (w.endsWith('ied')) out.push(w.slice(0, -3) + 'y');
	if (w.endsWith('es')) out.push(w.slice(0, -2));
	if (w.endsWith('s') && !w.endsWith('ss')) out.push(w.slice(0, -1));
	if (w.endsWith('ed')) out.push(w.slice(0, -2), w.slice(0, -1));
	if (w.endsWith('ing')) out.push(w.slice(0, -3), w.slice(0, -3) + 'e');
	if (w.endsWith('ly')) out.push(w.slice(0, -2));
	return [...new Set(out)].filter((x) => x.length > 1);
}

export async function lookupAll(word: string, fetchFn: typeof fetch = fetch, firstOnly = false): Promise<Definition[]> {
	const results: Definition[] = [];
	const seen = new Set<string>();
	for (const c of candidates(word)) {
		try {
			const res = await fetchFn(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(c)}`);
			if (!res.ok) continue;
			const data = (await res.json()) as ApiEntry[];
			for (const entry of data) for (const meaning of entry.meanings ?? []) for (const def of meaning.definitions ?? []) {
				const key = `${meaning.partOfSpeech ?? ''}:${def.definition.trim().toLowerCase()}`;
				if (!def.definition.trim() || seen.has(key)) continue;
				seen.add(key);
				results.push({
					word: entry.word,
					definition: def.definition,
					partOfSpeech: meaning.partOfSpeech ?? null,
					example: def.example ?? null,
					phonetic: entry.phonetic ?? entry.phonetics?.find((p) => p.text)?.text ?? null
				});
				if (firstOnly) return results;
			}
		} catch {
			/* network hiccup: try next candidate */
		}
	}
	return results;
}

export async function lookup(word: string, fetchFn: typeof fetch = fetch): Promise<Definition | null> {
	return (await lookupAll(word, fetchFn, true))[0] ?? null;
}

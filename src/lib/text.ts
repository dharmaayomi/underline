export function levenshtein(a: string, b: string): number {
	const m = a.length;
	const n = b.length;
	if (!m) return n;
	if (!n) return m;
	let prev = Array.from({ length: n + 1 }, (_, i) => i);
	for (let i = 1; i <= m; i++) {
		const cur = [i];
		for (let j = 1; j <= n; j++) {
			cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
		}
		prev = cur;
	}
	return prev[n];
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s']/g, ' ').replace(/\s+/g, ' ').trim();

const SPOKEN_INDEX: Record<string, number> = {
	a: 0, ay: 0, eh: 0, one: 0, '1': 0, first: 0,
	b: 1, be: 1, bee: 1, two: 1, '2': 1, second: 1,
	c: 2, see: 2, sea: 2, three: 2, '3': 2, third: 2,
	d: 3, dee: 3, four: 3, '4': 3, fourth: 3
};

/** Map what you said ("B", "option two", or the answer itself) to an option index. */
export function matchSpoken(spoken: string, options: string[]): number | null {
	const s = norm(spoken).replace(/^(option|answer|letter|number)\s+/, '');
	if (s in SPOKEN_INDEX && SPOKEN_INDEX[s] < options.length) return SPOKEN_INDEX[s];

	let best = -1;
	let bestScore = 0;
	options.forEach((opt, i) => {
		const o = norm(opt);
		let score: number;
		if (!o.includes(' ')) {
			score = 1 - levenshtein(s.split(' ')[0] ?? '', o) / Math.max(o.length, 1);
		} else {
			const a = new Set(s.split(' ').filter((w) => w.length > 2));
			const b = new Set(o.split(' ').filter((w) => w.length > 2));
			const inter = [...a].filter((w) => b.has(w)).length;
			score = a.size ? inter / Math.min(a.size, b.size || 1) : 0;
		}
		if (score > bestScore) {
			bestScore = score;
			best = i;
		}
	});
	return bestScore >= 0.6 ? best : null;
}

/** "Gleamed." -> "gleamed" */
export const cleanWord = (s: string) =>
	s.trim().replace(/[^A-Za-z'\- ]/g, '').replace(/^['-]+|['-]+$/g, '').trim();

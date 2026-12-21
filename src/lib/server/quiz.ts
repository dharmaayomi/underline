import type { Question, QuizMode } from '#lib/types';
import type { Card } from './db/schema';
import { FALLBACK_WORDS } from './fallback';

export function shuffle<T>(arr: T[]): T[] {
	const a = [...arr];
	for (let i = a.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[a[i], a[j]] = [a[j], a[i]];
	}
	return a;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Hide the answer word (and its forms) inside a sentence or definition. */
export function maskWord(text: string, word: string): string {
	const stem = word.toLowerCase().slice(0, Math.max(3, word.length - 2));
	return text.replace(new RegExp(`\\b${escapeRe(stem)}\\w*`, 'gi'), '_____');
}

export function buildQuiz(selected: Card[], pool: Card[], mode: QuizMode): Question[] {
	const deck = [
		...pool.filter((c) => c.definition.trim()).map((c) => ({ word: c.word, definition: c.definition })),
		...FALLBACK_WORDS
	];

	const eligible = selected.filter((c) => c.definition.trim());
	const firstMode = Math.random() < 0.5 ? 'meaning' : 'word';
	const modes = shuffle(eligible.map((_, i) => i % 2 === 0 ? firstMode : firstMode === 'meaning' ? 'word' : 'meaning'));
	return eligible
		.map((c, i) => {
			const m: 'meaning' | 'word' = mode === 'mix' ? modes[i] : mode;
			const pick = (x: { word: string; definition: string }) => (m === 'meaning' ? x.definition : x.word);
			const correctText = pick(c);

			const seen = new Set([correctText.trim().toLowerCase()]);
			const distractors: string[] = [];
			// Prefer your own words (harder, more useful), then the fallback list.
			const own = shuffle(deck.slice(0, deck.length - FALLBACK_WORDS.length));
			const extra = shuffle(FALLBACK_WORDS);
			for (const o of [...own, ...extra]) {
				if (o.word.toLowerCase() === c.word.toLowerCase()) continue;
				const k = pick(o).trim().toLowerCase();
				if (seen.has(k)) continue;
				seen.add(k);
				distractors.push(pick(o));
				if (distractors.length === 3) break;
			}

			const options = shuffle([correctText, ...distractors]);
			return {
				cardId: c.id,
				bookId: c.bookId,
				mode: m,
				word: c.word,
				prompt: m === 'meaning' ? c.word : maskWord(c.definition, c.word),
				hint: c.sentence ? (m === 'word' ? maskWord(c.sentence, c.word) : c.sentence) : null,
				options,
				answer: options.indexOf(correctText),
				definition: c.definition,
				example: c.example,
				sentence: c.sentence,
				phonetic: c.phonetic
			};
		});
}

import type { Attempt, Book, Card } from './db/schema';

export type Tip = {
	title: string;
	body: string;
	tone: 'blue' | 'green' | 'amber' | 'red';
	href?: string;
	cta?: string;
};

const DAY = 86_400_000;
export const dayKey = (d: Date, offsetMin = 0) => new Date(d.getTime() + offsetMin * 60_000).toISOString().slice(0, 10);

export function dayStreak(dates: Date[], offsetMin = 0): number {
	const days = new Set(dates.map((d) => dayKey(d, offsetMin)));
	let cursor = Date.now();
	if (!days.has(dayKey(new Date(cursor), offsetMin))) cursor -= DAY; // today not done yet is fine
	let streak = 0;
	while (days.has(dayKey(new Date(cursor), offsetMin))) {
		streak++;
		cursor -= DAY;
	}
	return streak;
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

export function analyze(cards: Card[], attempts: Attempt[], books: Book[], offsetMin = 0) {
	const cardById = new Map(cards.map((c) => [c.id, c]));
	const total = attempts.length;
	const right = attempts.filter((a) => a.correct).length;
	const wrong = total - right;

	// per card
	const per = new Map<string, { right: number; wrong: number }>();
	for (const a of attempts) {
		const s = per.get(a.cardId) ?? { right: 0, wrong: 0 };
		if (a.correct) s.right++;
		else s.wrong++;
		per.set(a.cardId, s);
	}
	const missed = [...per.entries()]
		.filter(([, s]) => s.wrong > 0)
		.flatMap(([id, s]) => {
			const c = cardById.get(id);
			return c ? [{ id, word: c.word, definition: c.definition, bookId: c.bookId, wrong: s.wrong, right: s.right, accuracy: pct(s.right, s.right + s.wrong) }] : [];
		})
		.sort((a, b) => b.wrong - a.wrong || a.accuracy - b.accuracy)
		.slice(0, 8);
	const weak = missed.filter((m) => m.accuracy < 60);

	// last 14 days
	const days = Array.from({ length: 14 }, (_, i) => {
		const key = dayKey(new Date(Date.now() - (13 - i) * DAY), offsetMin);
		const d = new Date(key + 'T00:00:00Z');
		return { key, label: d.toLocaleDateString('en-US', { weekday: 'narrow', timeZone: 'UTC' }), date: d.getUTCDate(), right: 0, wrong: 0 };
	});
	const dayIndex = new Map(days.map((d, i) => [d.key, i]));
	for (const a of attempts) {
		const i = dayIndex.get(dayKey(a.createdAt, offsetMin));
		if (i === undefined) continue;
		if (a.correct) days[i].right++;
		else days[i].wrong++;
	}

	// modes
	const modes = { meaning: { total: 0, right: 0 }, word: { total: 0, right: 0 } };
	for (const a of attempts) {
		modes[a.mode].total++;
		if (a.correct) modes[a.mode].right++;
	}

	// confusions: which word you picked instead
	const defToWord = new Map(cards.map((c) => [c.definition.trim().toLowerCase(), c.word]));
	const conf = new Map<string, { word: string; with: string; count: number }>();
	for (const a of attempts) {
		if (a.correct || !a.chosen) continue;
		const c = cardById.get(a.cardId);
		if (!c) continue;
		const other = a.mode === 'word' ? a.chosen : defToWord.get(a.chosen.trim().toLowerCase());
		if (!other || other.toLowerCase() === c.word.toLowerCase()) continue;
		const key = [c.word, other].sort().join('|');
		const e = conf.get(key) ?? { word: c.word, with: other, count: 0 };
		e.count++;
		conf.set(key, e);
	}
	const confusions = [...conf.values()].sort((a, b) => b.count - a.count).slice(0, 5);

	// speed
	const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : 0);
	const msRight = avg(attempts.filter((a) => a.correct && a.ms).map((a) => a.ms!));
	const msWrong = avg(attempts.filter((a) => !a.correct && a.ms).map((a) => a.ms!));

	// books
	const perBook = books.map((b) => {
		const bc = cards.filter((c) => c.bookId === b.id);
		const ba = attempts.filter((a) => a.bookId === b.id);
		const br = ba.filter((a) => a.correct).length;
		return { id: b.id, title: b.title, words: bc.length, mastered: bc.filter((c) => c.box >= 4).length, attempts: ba.length, wrong: ba.length - br, accuracy: pct(br, ba.length) };
	});

	const levels = [1, 2, 3, 4, 5].map((box) => cards.filter((c) => c.box === box).length);
	const neverQuizzed = cards.filter((c) => !per.has(c.id)).length;
	const streak = dayStreak(attempts.map((a) => a.createdAt), offsetMin);
	const accuracy = pct(right, total);

	// ---------- what to improve ----------
	const tips: Tip[] = [];
	if (total === 0) {
		tips.push({ title: 'Take your first quiz', body: 'Analytics wake up after your first few answers. A 10-word quiz takes about 2 minutes.', tone: 'blue', href: '/quiz?go=1&n=10', cta: 'Start quiz' });
	}
	if (weak.length) {
		tips.push({
			title: 'Re-study your trouble words',
			body: `${weak.slice(0, 4).map((w) => `“${w.word}”`).join(', ')} keep tripping you up. Re-read the sentence from the book, say each word out loud with the mic, then retry only these.`,
			tone: 'red',
			href: `/quiz?go=1&mode=mix&ids=${weak.map((w) => w.id).join(',')}`,
			cta: 'Drill weak words'
		});
	}
	if (total >= 10 && accuracy < 60) {
		tips.push({ title: 'Go shorter and slower', body: `You’re at ${accuracy}% overall. Do 5-word sessions and read each card’s book sentence before answering. Accuracy first, speed later.`, tone: 'amber', href: '/quiz?go=1&n=5', cta: '5-word quiz' });
	}
	const accM = pct(modes.meaning.right, modes.meaning.total);
	const accW = pct(modes.word.right, modes.word.total);
	if (modes.meaning.total >= 5 && modes.word.total >= 5) {
		if (accW + 15 < accM) {
			tips.push({ title: 'Recognition > recall', body: `You know meanings (${accM}%) but struggle to pull up the word itself (${accW}%). Practise “Meaning → Word” and try using each word in a sentence.`, tone: 'amber', href: '/quiz?go=1&mode=word', cta: 'Practise recall' });
		} else if (accM + 15 < accW) {
			tips.push({ title: 'Sharpen exact meanings', body: `You spot the right word (${accW}%) but mix up definitions (${accM}%). Read the full definition and the example out loud before moving on.`, tone: 'amber', href: '/quiz?go=1&mode=meaning', cta: 'Practise meanings' });
		}
	}
	if (confusions.length) {
		const c = confusions[0];
		tips.push({ title: `Don’t mix up “${c.word}” and “${c.with}”`, body: `You swapped these ${c.count}×. Write one sentence for each that shows the difference.`, tone: 'blue' });
	}
	if (msWrong > 6000 && msWrong > msRight * 1.3) {
		tips.push({ title: 'Hesitation = a word to review', body: `Wrong answers take you ${(msWrong / 1000).toFixed(1)}s vs ${(msRight / 1000).toFixed(1)}s for right ones. If you’re unsure after ~5s, that word needs another read, not a guess.`, tone: 'blue' });
	}
	const weakBook = perBook.filter((b) => b.attempts >= 5).sort((a, b) => a.accuracy - b.accuracy)[0];
	if (weakBook && weakBook.accuracy < 70 && perBook.length > 1) {
		tips.push({ title: `Focus on “${weakBook.title}”`, body: `Your weakest book at ${weakBook.accuracy}%. Give it the next session.`, tone: 'amber', href: `/quiz?go=1&book=${weakBook.id}`, cta: 'Quiz this book' });
	}
	if (neverQuizzed > 0 && total > 0) {
		tips.push({ title: `${neverQuizzed} word${neverQuizzed > 1 ? 's' : ''} never quizzed`, body: 'New words stick best when tested within a day of underlining them.', tone: 'blue', href: '/quiz?go=1&n=10', cta: 'Quiz new words' });
	}
	if (total > 0 && streak === 0) {
		tips.push({ title: 'Get the streak back', body: '5 minutes a day beats one long session a week. Spaced repetition only works if you show up.', tone: 'amber' });
	}
	if (total >= 20 && accuracy >= 85) {
		tips.push({ title: 'You’re crushing it', body: `${accuracy}% accuracy. Time to underline more words from your next chapter.`, tone: 'green', href: '/scan', cta: 'Scan a page' });
	}

	return {
		total,
		right,
		wrong,
		accuracy,
		streak,
		words: cards.length,
		mastered: levels[3] + levels[4],
		neverQuizzed,
		levels,
		days,
		modes: { meaning: { ...modes.meaning, accuracy: accM }, word: { ...modes.word, accuracy: accW } },
		missed,
		confusions,
		speed: { right: msRight, wrong: msWrong },
		perBook,
		tips: tips.slice(0, 5)
	};
}

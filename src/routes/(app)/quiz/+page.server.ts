import { desc, eq } from 'drizzle-orm';
import { db } from '#lib/server/db';
import { book, card } from '#lib/server/db/schema';
import { requireUser } from '#lib/server/guard';
import { buildQuiz, shuffle } from '#lib/server/quiz';
import type { QuizMode } from '#lib/types';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const u = requireUser(locals);
	const sp = url.searchParams;
	const bookId = sp.get('book') ?? '';
	const m = sp.get('mode');
	const mode: QuizMode = m === 'meaning' || m === 'word' ? m : 'mix';
	const ids = (sp.get('ids') ?? '').split(',').filter(Boolean);

	const [bookRows, all] = await Promise.all([
		db.select({ id: book.id, title: book.title }).from(book).where(eq(book.userId, u.id)).orderBy(desc(book.createdAt)),
		db.select().from(card).where(eq(card.userId, u.id))
	]);
	const ready = all.filter((c) => c.definition.trim());
	const due = Date.now();
	const books = bookRows.map((b) => {
		const bc = ready.filter((c) => c.bookId === b.id);
		return { ...b, ready: bc.length, due: bc.filter((c) => c.dueAt.getTime() <= due).length };
	});
	// any count the user picks, capped at 100 so one round stays sane; slicing below caps it at the deck size anyway
	const n = Math.min(100, Math.max(1, Math.round(Number(sp.get('n'))) || 10));
	const setup = { bookId, mode, n };
	const retryBase = `/quiz?go=1&mode=${mode}&n=${n}${bookId ? `&book=${bookId}` : ''}`;

	if (sp.get('go') !== '1') return { books, setup, counts: { total: all.length, ready: ready.length }, questions: null, seed: 0, retryBase };

	let pool = bookId ? ready.filter((c) => c.bookId === bookId) : ready;
	if (ids.length) pool = pool.filter((c) => ids.includes(c.id));

	// due first, then weakest box, then random
	const now = Date.now();
	const ordered = pool
		.map((c) => ({ c, r: Math.random(), due: c.dueAt.getTime() <= now ? 0 : 1 }))
		.sort((a, b) => a.due - b.due || a.c.box - b.c.box || a.r - b.r)
		.map((x) => x.c);

	const questions = shuffle(buildQuiz(ordered.slice(0, n), ready, mode));
	return { books, setup, counts: { total: all.length, ready: ready.length }, questions, seed: Date.now(), retryBase };
};

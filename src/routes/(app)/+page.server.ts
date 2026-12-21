import { redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '#lib/server/db';
import { attempt, book, card } from '#lib/server/db/schema';
import { requireUser } from '#lib/server/guard';
import { dayStreak } from '#lib/server/analytics';
import { DEMO_BOOK, DEMO_WORDS } from '#lib/server/demo';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies }) => {
	const u = requireUser(locals);
	const tzo = Number(cookies.get('tzo') ?? 0) || 0;
	const [books, cards, attempts] = await Promise.all([
		db.select().from(book).where(eq(book.userId, u.id)),
		db.select().from(card).where(eq(card.userId, u.id)),
		db.select({ correct: attempt.correct, createdAt: attempt.createdAt }).from(attempt).where(eq(attempt.userId, u.id))
	]);
	const now = Date.now();
	const isDue = (c: (typeof cards)[number]) => !!c.definition && c.dueAt.getTime() <= now;
	const right = attempts.filter((a) => a.correct).length;

	return {
		stats: {
			words: cards.length,
			due: cards.filter(isDue).length,
			mastered: cards.filter((c) => c.box >= 4).length,
			accuracy: attempts.length ? Math.round((right / attempts.length) * 100) : null,
			streak: dayStreak(attempts.map((a) => a.createdAt), tzo)
		},
		books: books
			.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
			.map((b) => {
				const bc = cards.filter((c) => c.bookId === b.id);
				return { id: b.id, title: b.title, author: b.author, total: bc.length, mastered: bc.filter((c) => c.box >= 4).length, due: bc.filter(isDue).length };
			}),
		recent: cards
			.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
			.slice(0, 6)
			.map((c) => ({ id: c.id, word: c.word, definition: c.definition, bookId: c.bookId }))
	};
};

export const actions: Actions = {
	seedDemo: async ({ locals }) => {
		const u = requireUser(locals);
		const [b] = await db.insert(book).values({ userId: u.id, ...DEMO_BOOK }).returning();
		await db.insert(card).values(DEMO_WORDS.map((w) => ({ ...w, userId: u.id, bookId: b.id })));
		redirect(303, `/books/${b.id}`);
	}
};

import { fail, redirect } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { db } from '#lib/server/db';
import { attempt, book, card } from '#lib/server/db/schema';
import { requireUser } from '#lib/server/guard';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const u = requireUser(locals);
	const [books, cards, attempts] = await Promise.all([
		db.select().from(book).where(eq(book.userId, u.id)),
		db.select({ bookId: card.bookId, box: card.box }).from(card).where(eq(card.userId, u.id)),
		db.select({ bookId: attempt.bookId, correct: attempt.correct }).from(attempt).where(eq(attempt.userId, u.id))
	]);
	return {
		books: books
			.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
			.map((b) => {
				const bc = cards.filter((c) => c.bookId === b.id);
				const ba = attempts.filter((a) => a.bookId === b.id);
				return {
					...b,
					total: bc.length,
					mastered: bc.filter((c) => c.box >= 4).length,
					accuracy: ba.length ? Math.round((ba.filter((a) => a.correct).length / ba.length) * 100) : null
				};
			})
	};
};

export const actions: Actions = {
	create: async ({ locals, request }) => {
		const u = requireUser(locals);
		const f = await request.formData();
		const title = String(f.get('title') ?? '').trim();
		const author = String(f.get('author') ?? '').trim() || null;
		if (!title) return fail(400, { error: 'Give the book a title' });
		const [b] = await db.insert(book).values({ userId: u.id, title, author }).returning();
		redirect(303, `/books/${b.id}`);
	},
	delete: async ({ locals, request }) => {
		const u = requireUser(locals);
		const id = String((await request.formData()).get('id') ?? '');
		await db.delete(book).where(and(eq(book.id, id), eq(book.userId, u.id)));
		return { deleted: true };
	}
};

import { eq } from 'drizzle-orm';
import { db } from '#lib/server/db';
import { attempt, book, card } from '#lib/server/db/schema';
import { requireUser } from '#lib/server/guard';
import { analyze } from '#lib/server/analytics';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies }) => {
	const u = requireUser(locals);
	const [books, cards, attempts] = await Promise.all([
		db.select().from(book).where(eq(book.userId, u.id)),
		db.select().from(card).where(eq(card.userId, u.id)),
		db.select().from(attempt).where(eq(attempt.userId, u.id))
	]);
	return { a: analyze(cards, attempts, books, Number(cookies.get('tzo') ?? 0) || 0) };
};

import { desc, eq } from 'drizzle-orm';
import { db } from '#lib/server/db';
import { book } from '#lib/server/db/schema';
import { requireUser } from '#lib/server/guard';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const u = requireUser(locals);
	const books = await db.select({ id: book.id, title: book.title }).from(book).where(eq(book.userId, u.id)).orderBy(desc(book.createdAt));
	return { books, preselect: url.searchParams.get('book') };
};

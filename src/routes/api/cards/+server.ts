import { error, json } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { db } from '#lib/server/db';
import { book, card } from '#lib/server/db/schema';
import { lookup } from '#lib/server/dictionary';
import type { RequestHandler } from './$types';

interface Body {
	bookId?: string | null;
	newBookTitle?: string;
	items: { word: string; sentence?: string | null; page?: number | null }[];
}

export const POST: RequestHandler = async ({ locals, request, fetch }) => {
	const u = locals.user;
	if (!u) error(401);
	const body = (await request.json()) as Body;

	let bookId = body.bookId ?? null;
	if (!bookId) {
		const title = body.newBookTitle?.trim();
		if (!title) error(400, 'Book is required');
		const [b] = await db.insert(book).values({ userId: u.id, title }).returning();
		bookId = b.id;
	} else {
		const [b] = await db.select({ id: book.id }).from(book).where(and(eq(book.id, bookId), eq(book.userId, u.id)));
		if (!b) error(404, 'Book not found');
	}

	const existing = new Set(
		(await db.select({ word: card.word }).from(card).where(eq(card.bookId, bookId))).map((c) => c.word.toLowerCase())
	);
	const items = (body.items ?? [])
		.map((i) => ({ ...i, word: i.word.trim() }))
		.filter((i) => i.word && !existing.has(i.word.toLowerCase()))
		.slice(0, 60);

	const defs = await Promise.all(items.map((i) => lookup(i.word, fetch)));
	const rows = items.map((i, k) => ({
		userId: u.id,
		bookId: bookId!,
		word: i.word,
		definition: defs[k]?.definition ?? '',
		partOfSpeech: defs[k]?.partOfSpeech ?? null,
		example: defs[k]?.example ?? null,
		phonetic: defs[k]?.phonetic ?? null,
		sentence: i.sentence ?? null,
		page: i.page ?? null
	}));
	if (rows.length) await db.insert(card).values(rows);

	return json({ bookId, added: rows.length, missing: rows.filter((r) => !r.definition).map((r) => r.word) });
};

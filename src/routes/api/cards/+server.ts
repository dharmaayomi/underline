import { error, json } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { db } from '#lib/server/db';
import { book, card } from '#lib/server/db/schema';
import { lookup, pool } from '#lib/server/dictionary';
import type { RequestHandler } from './$types';

interface Body {
	bookId?: string | null;
	newBookTitle?: string;
	items: { word: string; sentence?: string | null; page?: number | null }[];
}

const tidy = (w: string) => w.replace(/\s+/g, ' ').trim();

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
		.map((i) => ({ ...i, word: tidy(i.word) }))
		.filter((i) => i.word && !existing.has(i.word.toLowerCase()))
		.slice(0, 60);

	// was: Promise.all(14 words x ~3 candidates) at once -> dictionary API answered 429 -> every meaning empty
	const defs = await pool(items, 3, (i) => lookup(i.word, fetch));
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

/** Re-fetch meanings for cards that were saved empty. Body: { bookId }. */
export const PATCH: RequestHandler = async ({ locals, request, fetch }) => {
	const u = locals.user;
	if (!u) error(401);
	const { bookId } = (await request.json()) as { bookId: string };
	const empty = await db
		.select({ id: card.id, word: card.word })
		.from(card)
		.where(and(eq(card.bookId, bookId), eq(card.userId, u.id), eq(card.definition, '')));

	const defs = await pool(empty, 3, (c) => lookup(c.word, fetch));
	let filled = 0;
	for (const [k, c] of empty.entries()) {
		const d = defs[k];
		if (!d) continue;
		await db
			.update(card)
			.set({ definition: d.definition, partOfSpeech: d.partOfSpeech, example: d.example, phonetic: d.phonetic })
			.where(eq(card.id, c.id));
		filled++;
	}
	return json({ filled, stillMissing: empty.filter((_, k) => !defs[k]).map((c) => c.word) });
};

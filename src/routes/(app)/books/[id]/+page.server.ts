import { error, fail } from '@sveltejs/kit';
import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from '#lib/server/db';
import { attempt, book, card } from '#lib/server/db/schema';
import { requireUser } from '#lib/server/guard';
import { lookup } from '#lib/server/dictionary';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const u = requireUser(locals);
	const [b] = await db.select().from(book).where(and(eq(book.id, params.id), eq(book.userId, u.id)));
	if (!b) error(404, 'Book not found');
	const [cards, atts] = await Promise.all([
		db.select().from(card).where(eq(card.bookId, b.id)).orderBy(desc(card.createdAt)),
		db.select({ cardId: attempt.cardId, correct: attempt.correct }).from(attempt).where(eq(attempt.bookId, b.id))
	]);
	const s = new Map<string, { right: number; wrong: number }>();
	for (const a of atts) {
		const e = s.get(a.cardId) ?? { right: 0, wrong: 0 };
		if (a.correct) e.right++;
		else e.wrong++;
		s.set(a.cardId, e);
	}
	return { book: b, cards: cards.map((c) => ({ ...c, ...(s.get(c.id) ?? { right: 0, wrong: 0 }) })) };
};

export const actions: Actions = {
	add: async ({ locals, params, request, fetch }) => {
		const u = requireUser(locals);
		const [b] = await db.select({ id: book.id }).from(book).where(and(eq(book.id, params.id), eq(book.userId, u.id)));
		if (!b) error(404, 'Book not found');

		const f = await request.formData();
		const str = (k: string) => String(f.get(k) ?? '').trim();
		const word = str('word').replace(/[.,!?;:"“”]+$/g, '');
		if (!word) return fail(400, { error: 'Type or say a word first' });

		const dup = await db
			.select({ id: card.id })
			.from(card)
			.where(and(eq(card.bookId, b.id), sql`lower(${card.word}) = ${word.toLowerCase()}`));
		if (dup.length) return fail(400, { error: `“${word}” is already in this book` });

		let definition = str('definition');
		let partOfSpeech = str('partOfSpeech') || null;
		let example = str('example') || null;
		let phonetic = str('phonetic') || null;
		if (!definition) {
			const d = await lookup(word, fetch);
			if (d) ({ definition, partOfSpeech, example, phonetic } = d);
		}
		const page = Number(str('page')) || null;

		await db.insert(card).values({ userId: u.id, bookId: b.id, word, definition: definition ?? '', partOfSpeech, example, phonetic, sentence: str('sentence') || null, page });
		return { added: word, missing: !definition };
	},
	update: async ({ locals, request }) => {
		const u = requireUser(locals);
		const f = await request.formData();
		const id = String(f.get('id') ?? '');
		const definition = String(f.get('definition') ?? '').trim();
		await db.update(card).set({ definition }).where(and(eq(card.id, id), eq(card.userId, u.id)));
		return { updated: true };
	},
	remove: async ({ locals, request }) => {
		const u = requireUser(locals);
		const id = String((await request.formData()).get('id') ?? '');
		await db.delete(card).where(and(eq(card.id, id), eq(card.userId, u.id)));
		return { removed: true };
	}
};

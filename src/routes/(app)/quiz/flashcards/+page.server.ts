import { desc, eq } from 'drizzle-orm';
import { db } from '#lib/server/db';
import { book, card } from '#lib/server/db/schema';
import { requireUser } from '#lib/server/guard';
import { shuffle } from '#lib/server/quiz';
import type { PageServerLoad } from './$types';

/** Flip cards to learn words before quizzing. Read-only: flipping never changes a card's level. */
export const load: PageServerLoad = async ({ locals, url }) => {
	const u = requireUser(locals);
	const [bookRows, all] = await Promise.all([
		db.select({ id: book.id, title: book.title }).from(book).where(eq(book.userId, u.id)).orderBy(desc(book.createdAt)),
		db
			.select({ id: card.id, bookId: card.bookId, word: card.word, definition: card.definition, partOfSpeech: card.partOfSpeech, example: card.example, phonetic: card.phonetic, sentence: card.sentence })
			.from(card)
			.where(eq(card.userId, u.id))
	]);
	const ready = all.filter((c) => c.definition.trim());
	const books = bookRows.map((b) => ({ ...b, ready: ready.filter((c) => c.bookId === b.id).length }));
	const wanted = url.searchParams.get('book') ?? '';
	const bookId = books.some((b) => b.id === wanted) ? wanted : '';
	return { books, totalReady: ready.length, bookId, cards: shuffle(bookId ? ready.filter((c) => c.bookId === bookId) : ready) };
};

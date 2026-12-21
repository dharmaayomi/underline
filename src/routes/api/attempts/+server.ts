import { error, json } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { db } from '#lib/server/db';
import { attempt, card } from '#lib/server/db/schema';
import { nextReview } from '#lib/server/srs';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals, request }) => {
	const u = locals.user;
	if (!u) error(401);
	const b = (await request.json()) as { cardId: string; correct: boolean; chosen?: string; mode: 'meaning' | 'word'; ms?: number };
	const [c] = await db.select().from(card).where(and(eq(card.id, b.cardId), eq(card.userId, u.id)));
	if (!c) error(404);

	const correct = !!b.correct;
	await db.insert(attempt).values({
		userId: u.id,
		cardId: c.id,
		bookId: c.bookId,
		correct,
		mode: b.mode === 'word' ? 'word' : 'meaning',
		chosen: b.chosen?.slice(0, 500) ?? null,
		ms: Number.isFinite(b.ms) ? Math.min(Math.round(b.ms!), 600_000) : null
	});
	const next = nextReview(c.box, correct);
	await db.update(card).set(next).where(eq(card.id, c.id));
	return json({ ok: true, ...next });
};

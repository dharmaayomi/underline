import { error, json } from '@sveltejs/kit';
import { lookupAll } from '#lib/server/dictionary';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, locals, fetch }) => {
	if (!locals.user) error(401);
	const word = (url.searchParams.get('word') ?? '').trim();
	if (!word) return json([]);
	return json(await lookupAll(word, fetch));
};

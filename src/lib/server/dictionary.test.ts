import { strict as assert } from 'node:assert';
import { lookup, lookupAll } from './dictionary.ts';

const entries: Record<string, unknown> = {
	trifles: [{ word: 'trifles', meanings: [{ partOfSpeech: 'noun', definitions: [{ definition: 'Plural of trifle' }] }] }],
	trifle: [{ word: 'trifle', meanings: [
		{ partOfSpeech: 'noun', definitions: [{ definition: 'Something unimportant' }, { definition: 'A dessert' }] },
		{ partOfSpeech: 'verb', definitions: [{ definition: 'Waste time', example: 'Do not trifle.' }] }
	] }]
};
const fetchMock = (async (url: string | URL | Request) => {
	const word = decodeURIComponent(String(url).split('/').pop()!);
	return entries[word] ? Response.json(entries[word]) : new Response(null, { status: 404 });
}) as typeof fetch;

const meanings = await lookupAll('trifles', fetchMock);
assert.deepEqual(meanings.map((m) => m.definition), ['Plural of trifle', 'Something unimportant', 'A dessert', 'Waste time']);
assert.equal(meanings[3].example, 'Do not trifle.');
assert.equal((await lookup('trifles', fetchMock))?.definition, 'Plural of trifle');
assert.deepEqual(await lookupAll('unknown', fetchMock), []);

import { strict as assert } from 'node:assert';
import { registerHooks } from 'node:module';

registerHooks({ resolve(specifier, context, nextResolve) {
	return nextResolve(specifier === './fallback' ? './fallback.ts' : specifier, context);
} });
const { buildQuiz } = await import('./quiz.ts');
const cards = Array.from({ length: 6 }, (_, i) => ({ id: `${i}`, userId: 'user', bookId: 'book', word: `word${i}`, definition: `meaning${i}`, createdAt: new Date(), dueAt: new Date(), partOfSpeech: null, example: null, phonetic: null, sentence: null, page: null, box: 0 }));

for (let i = 0; i < 20; i++) {
	const questions = buildQuiz(cards, cards, 'mix');
	assert.equal(questions.filter((q) => q.mode === 'meaning').length, 3);
	assert.equal(questions.filter((q) => q.mode === 'word').length, 3);
	for (const q of questions) {
		assert.equal(q.options[q.answer], q.mode === 'meaning' ? q.definition : q.word);
		assert.equal(new Set(q.options).size, 4);
	}
}
assert.ok(buildQuiz(cards, cards, 'word').every((q) => q.mode === 'word'));

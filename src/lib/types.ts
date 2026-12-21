export type QuizMode = 'meaning' | 'word' | 'mix';

export interface Question {
	cardId: string;
	bookId: string;
	/** meaning = show the word, pick the definition. word = show the definition, pick the word. */
	mode: 'meaning' | 'word';
	word: string;
	prompt: string;
	hint: string | null;
	options: string[];
	answer: number;
	definition: string;
	example: string | null;
	sentence: string | null;
	phonetic: string | null;
}

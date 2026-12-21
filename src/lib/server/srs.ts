/** Days until next review per Leitner box (index = box). */
const INTERVAL_DAYS = [0, 0, 1, 3, 7, 16];

export function nextReview(box: number, correct: boolean) {
	const next = correct ? Math.min(box + 1, 5) : 1;
	return { box: next, dueAt: new Date(Date.now() + INTERVAL_DAYS[next] * 86_400_000) };
}

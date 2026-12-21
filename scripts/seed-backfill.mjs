// Backfill books + cards from scripts/backfill-data.json into one user's account.
// Usage: node scripts/seed-backfill.mjs <user-email> [--dry]
// Uses TURSO_DATABASE_URL from .env, or file:local.db. Safe to re-run: existing books/words are skipped.
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createClient } from '@libsql/client';

const [email, flag] = process.argv.slice(2);
if (!email) {
	console.error('Usage: node scripts/seed-backfill.mjs <user-email> [--dry]');
	process.exit(1);
}
const dry = flag === '--dry';
const books = JSON.parse(readFileSync(new URL('./backfill-data.json', import.meta.url), 'utf8'));
const url = process.env.TURSO_DATABASE_URL || 'file:local.db';
const db = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN || undefined });

const u = (await db.execute({ sql: 'select id from user where email = ?', args: [email] })).rows[0];
if (!u) {
	console.error(`No user with email ${email} in ${url.split('?')[0]}`);
	process.exit(1);
}
const now = Math.floor(Date.now() / 1000); // drizzle timestamp mode = seconds

const stmts = [];
let newBooks = 0, newCards = 0, skipped = 0;
for (const b of books) {
	let bookId = (await db.execute({ sql: 'select id from book where user_id = ? and lower(title) = lower(?)', args: [u.id, b.title] })).rows[0]?.id;
	const have = new Set();
	if (bookId) {
		const rows = (await db.execute({ sql: 'select word from card where book_id = ?', args: [bookId] })).rows;
		for (const r of rows) have.add(String(r.word).toLowerCase());
	} else {
		bookId = randomUUID();
		newBooks++;
		stmts.push({ sql: 'insert into book (id, user_id, title, author, created_at) values (?, ?, ?, ?, ?)', args: [bookId, u.id, b.title, b.author, now] });
	}
	for (const c of b.cards) {
		if (have.has(c.word.toLowerCase())) { skipped++; continue; }
		have.add(c.word.toLowerCase());
		newCards++;
		stmts.push({
			sql: 'insert into card (id, user_id, book_id, word, definition, part_of_speech, example, box, due_at, created_at) values (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)',
			args: [randomUUID(), u.id, bookId, c.word, c.definition, c.partOfSpeech, c.example, now, now]
		});
	}
}

console.log(`${dry ? '[dry run] ' : ''}${url.split('?')[0]}: ${newBooks} new books, ${newCards} new cards, ${skipped} already there`);
if (!dry && stmts.length) await db.batch(stmts, 'write'); // one transaction: all or nothing

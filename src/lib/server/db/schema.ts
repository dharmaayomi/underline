import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

const ts = (name: string) => integer(name, { mode: 'timestamp' });
const id = () => text('id').primaryKey().$defaultFn(() => crypto.randomUUID());
const now = () => new Date();

/* ---------- Better Auth tables ---------- */
export const user = sqliteTable('user', {
	id: text('id').primaryKey(),
	name: text('name').notNull(),
	email: text('email').notNull().unique(),
	emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
	image: text('image'),
	createdAt: ts('created_at').notNull().$defaultFn(now),
	updatedAt: ts('updated_at').notNull().$defaultFn(now)
});

export const session = sqliteTable('session', {
	id: text('id').primaryKey(),
	expiresAt: ts('expires_at').notNull(),
	token: text('token').notNull().unique(),
	createdAt: ts('created_at').notNull(),
	updatedAt: ts('updated_at').notNull(),
	ipAddress: text('ip_address'),
	userAgent: text('user_agent'),
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' })
});

export const account = sqliteTable('account', {
	id: text('id').primaryKey(),
	accountId: text('account_id').notNull(),
	providerId: text('provider_id').notNull(),
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	accessToken: text('access_token'),
	refreshToken: text('refresh_token'),
	idToken: text('id_token'),
	accessTokenExpiresAt: ts('access_token_expires_at'),
	refreshTokenExpiresAt: ts('refresh_token_expires_at'),
	scope: text('scope'),
	password: text('password'),
	createdAt: ts('created_at').notNull(),
	updatedAt: ts('updated_at').notNull()
});

export const verification = sqliteTable('verification', {
	id: text('id').primaryKey(),
	identifier: text('identifier').notNull(),
	value: text('value').notNull(),
	expiresAt: ts('expires_at').notNull(),
	createdAt: ts('created_at').$defaultFn(now),
	updatedAt: ts('updated_at').$defaultFn(now)
});

/* ---------- App tables ---------- */
export const book = sqliteTable(
	'book',
	{
		id: id(),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		title: text('title').notNull(),
		author: text('author'),
		createdAt: ts('created_at').notNull().$defaultFn(now)
	},
	(t) => [index('book_user_idx').on(t.userId)]
);

export const card = sqliteTable(
	'card',
	{
		id: id(),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		bookId: text('book_id')
			.notNull()
			.references(() => book.id, { onDelete: 'cascade' }),
		word: text('word').notNull(),
		definition: text('definition').notNull().default(''),
		partOfSpeech: text('part_of_speech'),
		example: text('example'),
		phonetic: text('phonetic'),
		/** The sentence from the book where you underlined it. */
		sentence: text('sentence'),
		page: integer('page'),
		/** Leitner box 1..5 (5 = mastered). */
		box: integer('box').notNull().default(1),
		dueAt: ts('due_at').notNull().$defaultFn(now),
		createdAt: ts('created_at').notNull().$defaultFn(now)
	},
	(t) => [index('card_user_idx').on(t.userId), index('card_book_idx').on(t.bookId)]
);

export const attempt = sqliteTable(
	'attempt',
	{
		id: id(),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		cardId: text('card_id')
			.notNull()
			.references(() => card.id, { onDelete: 'cascade' }),
		bookId: text('book_id').notNull(),
		correct: integer('correct', { mode: 'boolean' }).notNull(),
		mode: text('mode', { enum: ['meaning', 'word'] }).notNull(),
		chosen: text('chosen'),
		ms: integer('ms'),
		createdAt: ts('created_at').notNull().$defaultFn(now)
	},
	(t) => [index('attempt_user_idx').on(t.userId), index('attempt_card_idx').on(t.cardId)]
);

export type Book = typeof book.$inferSelect;
export type Card = typeof card.$inferSelect;
export type Attempt = typeof attempt.$inferSelect;

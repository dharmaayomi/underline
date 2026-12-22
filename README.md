# Underline: vocabulary from the books you read

A PWA that turns the words you underline into 4-option flashcard quizzes, grouped by book, with analytics that tell you what to improve.

**Stack:** SvelteKit 2 + Svelte 5 (runes) · TypeScript · shadcn-svelte components · Tailwind v4 · Drizzle ORM · SQLite / Turso (libSQL) · Better Auth · Tesseract.js (on-device OCR) · Web Speech API (mic + pronunciation)

## Features
- **Books = decks.** Each book holds its own flashcards.
- **Add words 3 ways:** type, speak (mic), or **scan a photo**. The scanner reads the page on your phone and auto-highlights words that have a pen/pencil line under them. Tap any word on the photo to add or remove it, and use the sensitivity slider if it catches too much or too little.
- **Auto meaning:** definitions, part of speech, phonetics and examples come from the free Dictionary API (gleamed → gleam works). The sentence from the book is saved as context.
- **Quiz:** 4 options, 1 correct. Modes: Word → Meaning, Meaning → Word, or Mix. Answer by tap, keys 1–4 / A–D, or **voice** ("B", "option two", or say the answer). Spaced repetition (Leitner boxes 1–5) brings missed words back sooner.
- **Flashcards:** flip through a deck (or a mix of all books) before quizzing. Tap or Space/Enter to flip, ←/→ to move, hear the word spoken. Nothing is scored; at the end jump straight into a quiz on the same words.
- **Analytics:** accuracy, right vs wrong, 14-day chart, most-missed words, words you mix up, recall vs recognition, speed, per-book accuracy, memory levels, and a **"What you should improve"** coach with one-tap drills.
- **PWA:** installable, offline shell, neon blue + green dark theme, Space Grotesk + Inter fonts.
- **Demo book:** one click loads the words underlined on the sample *Crime and Punishment* page.

## How underline detection works
`src/lib/ocr/underline.ts`: Tesseract finds every word box and the line baseline. For each word, it scans a thin strip right under the baseline and measures how much of the word's width is covered by a dark horizontal stroke. Coverage ≥ sensitivity = underlined. It also auto-rotates sideways photos. Tips: flat page, even light, no heavy shadow, fill the frame. Very faint pencil? Raise sensitivity.
The OCR model (~10 MB) downloads once on first scan, then is cached by the browser.

## Setup (5 minutes)
You need **Node 20+** and **pnpm** (`npm i -g pnpm`).

```bash
pnpm install
cp .env.example .env      # skip if .env already exists (it's included, local mode)
pnpm db:push              # creates the tables in local.db
pnpm dev                  # http://localhost:5173
```
Create an account on the login screen and you're in.

### Use Turso (cloud SQLite) instead of the local file
```bash
turso db create underline
turso db show underline --url        # -> libsql://underline-<you>.turso.io
turso db tokens create underline     # -> long token
```
Put both in `.env`:
```
TURSO_DATABASE_URL=libsql://underline-<you>.turso.io
TURSO_AUTH_TOKEN=<token>
BETTER_AUTH_URL=https://your-domain.com   # your real URL in production
```
Then `pnpm db:push` again to create the tables on Turso.

### Phone testing (mic + camera)
The mic and camera only work on **HTTPS or localhost**. To test on your phone, deploy (Vercel/Netlify work with the included `adapter-auto`) or tunnel your dev server, e.g. `pnpm dlx cloudflared tunnel --url http://localhost:5173`, and set `BETTER_AUTH_URL` to that URL. Voice input works in Chrome, Edge, Safari and Android; not Firefox.

### Add more shadcn components
`components.json` is set up, so `pnpm dlx shadcn-svelte@latest add dialog` (etc.) drops into `src/lib/components/ui`.

## Project map
```
src/lib/server/db/schema.ts   Drizzle tables (Better Auth + book, card, attempt)
src/lib/server/auth.ts        Better Auth (email + password, Drizzle adapter)
src/lib/server/quiz.ts        builds 4-option questions
src/lib/server/analytics.ts   stats + "what to improve" rules
src/lib/server/srs.ts         spaced repetition intervals
src/lib/ocr/underline.ts      photo -> underlined words
src/lib/speech.svelte.ts      mic + text-to-speech
src/routes/(app)/…            home, books, scan, quiz, quiz/flashcards, stats
src/service-worker.ts         offline caching
```

<script lang="ts">
	import Brain from '@lucide/svelte/icons/brain';
	import Play from '@lucide/svelte/icons/play';
	import Layers from '@lucide/svelte/icons/layers';
	import { untrack } from 'svelte';
	import { Button } from '#lib/components/ui/button';
	import QuizRunner from '#lib/components/QuizRunner.svelte';
	import DeckPicker from '#lib/components/DeckPicker.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const modes = [
		{ v: 'mix', t: 'Mix', d: 'Both ways' },
		{ v: 'meaning', t: 'Word → Meaning', d: 'Recognise it' },
		{ v: 'word', t: 'Meaning → Word', d: 'Recall it (harder)' }
	];
	// form starts from the last-used setup, then the user owns it
	let bookId = $state(untrack(() => data.setup.bookId));
	let n = $state(untrack(() => data.setup.n));
	const deckSize = $derived(bookId ? (data.books.find((b) => b.id === bookId)?.ready ?? 0) : data.counts.ready);
	const max = $derived(Math.max(1, Math.min(100, deckSize)));
	$effect(() => {
		if (n > max) n = max;
	});
	const pill = 'cursor-pointer rounded-2xl bg-muted p-3 text-left transition has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring';
</script>

<svelte:head><title>Quiz · Underline</title></svelte:head>

{#if data.questions}
	{#if data.questions.length === 0}
		<div class="py-16 text-center">
			<Brain class="mx-auto size-10 text-brand/60" />
			<p class="mt-3 text-muted-foreground">No cards with meanings here yet.</p>
			<Button class="mt-4" variant="neon" href="/books">Add words</Button>
		</div>
	{:else}
		{#key data.seed}
			<QuizRunner questions={data.questions} retryBase={data.retryBase} />
		{/key}
	{/if}
{:else}
	<h1 class="sr-only">Quiz</h1>
	<p class="text-sm text-muted-foreground">4 options, 1 right answer. Due words come first. Answer by tap, keys 1–4, or your voice.</p>

	{#if data.counts.ready < 1}
		<div class="glass mt-6 rounded-3xl border p-8 text-center">
			<p class="text-muted-foreground">You need at least one card with a meaning.</p>
			<Button class="mt-4" variant="neon" href="/scan">Scan a page</Button>
		</div>
	{:else}
		<form method="GET" class="mt-6 space-y-6">
			<input type="hidden" name="go" value="1" />
			<div>
				<p class="mb-2 text-xs font-medium tracking-wider text-muted-foreground uppercase">Deck</p>
				<input type="hidden" name="book" value={bookId} />
				<DeckPicker books={data.books} totalReady={data.counts.ready} bind:bookId />
			</div>
			<fieldset>
				<legend class="mb-2 text-xs font-medium tracking-wider text-muted-foreground uppercase">Mode</legend>
				<div class="grid grid-cols-3 gap-2">
					{#each modes as m (m.v)}
						<label class={pill}><input type="radio" name="mode" value={m.v} class="sr-only" checked={data.setup.mode === m.v} /><div class="text-sm leading-tight font-bold">{m.t}</div><div class="mt-0.5 text-[11px] opacity-75">{m.d}</div></label>
					{/each}
				</div>
			</fieldset>
			<div class="rounded-3xl bg-muted p-5">
				<div class="flex items-center justify-between">
					<label for="quiz-n" class="font-semibold">Questions</label>
					<span class="font-display text-3xl font-bold text-brand tabular-nums">{n}</span>
				</div>
				<input id="quiz-n" type="range" name="n" min="1" {max} bind:value={n} class="mt-3 w-full accent-primary" />
				<p class="mt-1 text-xs text-muted-foreground">Up to {max} from this deck.</p>
			</div>
			<Button type="submit" variant="neon" size="lg" class="h-14 w-full rounded-full text-base font-bold"><Play class="size-5" /> Start quiz</Button>
			<!-- new or forgotten words: learn them first, no score -->
			<Button variant="outline" size="lg" class="-mt-3 h-12 w-full rounded-full" href="/quiz/flashcards{bookId ? `?book=${bookId}` : ''}"><Layers class="size-5" /> Just flip through flashcards</Button>
		</form>
	{/if}
{/if}

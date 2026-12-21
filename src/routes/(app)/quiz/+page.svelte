<script lang="ts">
	import Brain from '@lucide/svelte/icons/brain';
	import Play from '@lucide/svelte/icons/play';
	import { untrack } from 'svelte';
	import { Button } from '#lib/components/ui/button';
	import QuizRunner from '#lib/components/QuizRunner.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const modes = [
		{ v: 'mix', t: 'Mix', d: 'Both directions' },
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
	const pill = 'cursor-pointer rounded-2xl border bg-card/60 p-3 text-left transition hover:border-brand/60 has-[:checked]:border-brand has-[:checked]:bg-brand/10';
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
	<h1 class="text-2xl font-bold">Quiz</h1>
	<p class="mt-1 text-sm text-muted-foreground">4 options, 1 right answer. Due words come first. Answer by tap, keys 1–4, or your voice.</p>

	{#if data.counts.ready < 1}
		<div class="glass mt-6 rounded-3xl border p-8 text-center">
			<p class="text-muted-foreground">You need at least one card with a meaning.</p>
			<Button class="mt-4" variant="neon" href="/scan">Scan a page</Button>
		</div>
	{:else}
		<form method="GET" class="mt-6 space-y-6">
			<input type="hidden" name="go" value="1" />
			<fieldset class="space-y-2">
				<legend class="mb-2 text-xs font-medium tracking-wider text-muted-foreground uppercase">Deck</legend>
				<div class="grid gap-2 sm:grid-cols-2">
					<label class={pill}><input type="radio" name="book" value="" class="sr-only" bind:group={bookId} /><div class="font-semibold">Mix</div><div class="text-xs text-muted-foreground">All books · {data.counts.ready} cards</div></label>
					{#each data.books as b (b.id)}
						<label class="{pill} has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50"><input type="radio" name="book" value={b.id} class="sr-only" bind:group={bookId} disabled={b.ready === 0} /><div class="truncate font-semibold">{b.title}</div><div class="text-xs text-muted-foreground">{b.ready} cards</div></label>
					{/each}
				</div>
			</fieldset>
			<fieldset>
				<legend class="mb-2 text-xs font-medium tracking-wider text-muted-foreground uppercase">Mode</legend>
				<div class="grid gap-2 sm:grid-cols-3">
					{#each modes as m (m.v)}
						<label class={pill}><input type="radio" name="mode" value={m.v} class="sr-only" checked={data.setup.mode === m.v} /><div class="font-semibold">{m.t}</div><div class="text-xs text-muted-foreground">{m.d}</div></label>
					{/each}
				</div>
			</fieldset>
			<fieldset>
				<legend class="mb-2 text-xs font-medium tracking-wider text-muted-foreground uppercase">Questions</legend>
				<div class="flex items-center gap-3 rounded-2xl border bg-card/60 p-3">
					<input type="range" min="1" {max} bind:value={n} class="flex-1 accent-primary" aria-label="Number of questions" />
					<input type="number" name="n" min="1" {max} bind:value={n} class="h-10 w-16 rounded-xl border bg-background text-center font-display text-lg font-bold" aria-label="Number of questions" />
				</div>
				<p class="mt-1 text-xs text-muted-foreground">Up to {max} from this deck.</p>
			</fieldset>
			<Button type="submit" variant="neon" size="lg" class="w-full"><Play class="size-5" /> Start</Button>
		</form>
	{/if}
{/if}

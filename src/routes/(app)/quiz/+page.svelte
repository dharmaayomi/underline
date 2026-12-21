<script lang="ts">
	import Brain from '@lucide/svelte/icons/brain';
	import Play from '@lucide/svelte/icons/play';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import * as Drawer from '#lib/components/ui/drawer';
	import { Input } from '#lib/components/ui/input';
	import { cn } from '#lib/utils';
	import { untrack } from 'svelte';
	import { Button } from '#lib/components/ui/button';
	import QuizRunner from '#lib/components/QuizRunner.svelte';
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
	let deckOpen = $state(false);
	let deckQ = $state('');
	const deckBooks = $derived(data.books.filter((b) => b.title.toLowerCase().includes(deckQ.toLowerCase())));
	const deckTitle = $derived(bookId ? (data.books.find((b) => b.id === bookId)?.title ?? 'Mix · all books') : 'Mix · all books');
	const pick = (id: string) => ((bookId = id), (deckOpen = false));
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
			<div>
				<p class="mb-2 text-xs font-medium tracking-wider text-muted-foreground uppercase">Deck</p>
				<input type="hidden" name="book" value={bookId} />
				<Drawer.Root bind:open={deckOpen}>
					<Drawer.Trigger type="button" class="flex w-full items-center justify-between gap-3 rounded-2xl bg-primary p-4 text-left text-primary-foreground">
						<span class="min-w-0">
							<span class="block truncate font-semibold">{deckTitle}</span>
							<span class="text-xs opacity-80">{deckSize} cards</span>
						</span>
						<ChevronDown class="size-5 shrink-0 text-accent" />
					</Drawer.Trigger>
					<Drawer.Content class="max-h-[85dvh]">
						<Drawer.Header class="text-left">
							<Drawer.Title class="font-display text-xl font-bold">Choose a deck</Drawer.Title>
						</Drawer.Header>
						<div class="px-4">
							<Input bind:value={deckQ} placeholder="Search {data.books.length} books" aria-label="Search books" class="h-11 rounded-2xl border-0 bg-muted" />
						</div>
						<!-- pt-1 so the selected row's ring isn't clipped by the scroll edge -->
						<div class="mt-2 min-h-0 space-y-2 overflow-y-auto px-4 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))]">
							{#if !deckQ}
								<button type="button" onclick={() => pick('')} class={cn('flex w-full items-center justify-between rounded-2xl p-3 text-left transition', bookId === '' ? 'bg-brand/10 ring-2 ring-brand' : 'bg-muted')}>
									<span><span class="block font-semibold">Mix · all books</span><span class="text-xs text-muted-foreground">{data.counts.ready} cards</span></span>
									<span class="rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-accent-foreground">All</span>
								</button>
							{/if}
							{#each deckBooks as b (b.id)}
								<button type="button" disabled={b.ready === 0} onclick={() => pick(b.id)} class={cn('flex w-full items-center justify-between gap-3 rounded-2xl p-3 text-left transition disabled:opacity-50', bookId === b.id ? 'bg-brand/10 ring-2 ring-brand' : 'bg-muted')}>
									<span class="min-w-0"><span class="block truncate font-semibold">{b.title}</span><span class="text-xs text-muted-foreground">{b.ready} cards</span></span>
									{#if b.due}<span class="shrink-0 rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-accent-foreground">{b.due} due</span>{/if}
								</button>
							{:else}
								<p class="py-6 text-center text-sm text-muted-foreground">No books match.</p>
							{/each}
						</div>
					</Drawer.Content>
				</Drawer.Root>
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
		</form>
	{/if}
{/if}

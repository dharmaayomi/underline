<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Volume2 from '@lucide/svelte/icons/volume-2';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Brain from '@lucide/svelte/icons/brain';
	import Layers from '@lucide/svelte/icons/layers';
	import { Button } from '#lib/components/ui/button';
	import DeckPicker from '#lib/components/DeckPicker.svelte';
	import { goto } from '$app/navigation';
	import { speak } from '#lib/speech.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let i = $state(0);
	let flipped = $state(false);
	let cardEl = $state<HTMLButtonElement>();
	let busy = false;

	/** Turn to the edge, swap faces, turn back. The card ends with no transform, so its text stays sharp
	 *  (a card left at rotateY(180deg) gets drawn as a flattened bitmap and looks blurry). */
	async function flip() {
		if (busy) return;
		if (!cardEl || matchMedia('(prefers-reduced-motion: reduce)').matches) return void (flipped = !flipped);
		busy = true;
		const out = cardEl.animate([{ transform: 'perspective(1200px) rotateY(0)' }, { transform: 'perspective(1200px) rotateY(90deg)' }], { duration: 160, easing: 'ease-in', fill: 'forwards' });
		await out.finished;
		flipped = !flipped;
		const back = cardEl.animate([{ transform: 'perspective(1200px) rotateY(-90deg)' }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
		out.cancel();
		await back.finished;
		busy = false;
	}
	const total = $derived(data.cards.length);
	const done = $derived(i >= total);
	const c = $derived(data.cards[i]);
	const quizHref = $derived(`/quiz?go=1${data.bookId ? `&book=${data.bookId}` : ''}`);

	function go(step: number) {
		if (busy) return;
		flipped = false;
		i = Math.max(0, Math.min(total, i + step));
	}

	function pickDeck(id: string) {
		go(-total); // back to the first card of the new deck
		goto(`/quiz/flashcards${id ? `?book=${id}` : ''}`, { replaceState: true });
	}

	function onkeydown(e: KeyboardEvent) {
		const t = e.target as HTMLElement;
		if (done || t.closest('input, textarea')) return;
		if (e.key === ' ' || e.key === 'Enter') {
			if (t.closest('button, a')) return; // a focused button already handles Space/Enter itself
			e.preventDefault();
			flip();
		} else if (e.key === 'ArrowRight') go(1);
		else if (e.key === 'ArrowLeft') go(-1);
	}
</script>

<svelte:head><title>Flashcards · Underline</title></svelte:head>
<svelte:window {onkeydown} />

<h1 class="font-display text-xl font-bold"><Layers class="mr-1 inline size-5 text-brand" /> Flashcards</h1>
<p class="mt-1 mb-4 text-sm text-muted-foreground">Tap the card to see the meaning. Nothing is scored, so take your time.</p>
<DeckPicker books={data.books} totalReady={data.totalReady} bookId={data.bookId} onpick={pickDeck} />

{#if total === 0}
	<div class="glass mt-6 rounded-3xl border p-8 text-center">
		<p class="text-muted-foreground">No cards with meanings here yet.</p>
		<Button class="mt-4" variant="neon" href={data.bookId ? `/books/${data.bookId}` : '/books'}>Add words</Button>
	</div>
{:else if done}
	<div class="glass mt-6 rounded-3xl border p-8 text-center">
		<p class="font-display text-2xl font-bold">You went through all {total} cards</p>
		<p class="mt-1 text-sm text-muted-foreground">Ready to test yourself?</p>
		<div class="mt-5 grid gap-2 sm:grid-cols-2">
			<Button variant="outline" class="h-12 rounded-full" onclick={() => go(-total)}><RotateCcw class="size-4" /> Go again</Button>
			<Button variant="neon" class="h-12 rounded-full font-bold" href={quizHref}><Brain class="size-4" /> Quiz these words</Button>
		</div>
	</div>
{:else}
	<div class="mt-5 flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
		<div class="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><div class="h-full rounded-full bg-lime transition-all" style="width:{(i / total) * 100}%"></div></div>
		{i + 1} / {total}
	</div>

	<div class="relative mt-4">
		<button
			bind:this={cardEl}
			type="button"
			class="grid w-full rounded-3xl text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
			onclick={flip}
			aria-label={flipped ? `Meaning of ${c.word}. Tap to show the word` : `${c.word}. Tap to show the meaning`}
		>
			<!-- front: the word -->
			<div class={['col-start-1 row-start-1 flex min-h-80 flex-col items-center justify-center rounded-3xl border-l-8 border-l-primary bg-card p-6 text-center shadow-sm', flipped && 'invisible']} aria-hidden={flipped}>
				<p class="font-serif text-4xl font-bold wrap-anywhere sm:text-5xl">{c.word}</p>
				{#if c.phonetic}<p class="mt-2 text-muted-foreground">{c.phonetic}</p>{/if}
				<p class="mt-8 text-xs text-muted-foreground">Tap or press Space to flip</p>
			</div>
			<!-- back: meaning + the sentence it came from -->
			<div class={['col-start-1 row-start-1 flex min-h-80 flex-col justify-center rounded-3xl border-l-8 border-l-lime bg-card p-6 shadow-sm', !flipped && 'invisible']} aria-hidden={!flipped}>
				<div class="flex flex-wrap items-center gap-2">
					<p class="font-serif text-2xl font-bold">{c.word}</p>
					{#if c.partOfSpeech}<span class="rounded-full bg-muted px-3 py-0.5 text-xs font-semibold">{c.partOfSpeech}</span>{/if}
				</div>
				<p class="mt-3 font-serif text-xl leading-snug">{c.definition}</p>
				{#if c.sentence}<p class="mt-4 border-l-4 border-lime pl-3 font-serif text-muted-foreground italic">{c.sentence}</p>
				{:else if c.example}<p class="mt-4 font-serif text-sm text-muted-foreground">e.g. {c.example}</p>{/if}
			</div>
		</button>
		<!-- outside the flip button so it doesn't flip the card -->
		<Button size="icon" class="absolute top-4 right-4 rounded-2xl bg-lime text-lime-foreground hover:bg-lime/80" onclick={() => speak(c.word)} aria-label="Pronounce {c.word}"><Volume2 class="size-5" /></Button>
	</div>

	<div class="mt-4 grid grid-cols-[auto_1fr] gap-2">
		<Button variant="outline" size="icon" class="size-12 rounded-full" disabled={i === 0} onclick={() => go(-1)} aria-label="Previous card"><ChevronLeft class="size-5" /></Button>
		<Button variant="neon" class="h-12 rounded-full font-bold" onclick={() => go(1)}>{i + 1 === total ? 'Finish' : 'Next'} <ChevronRight class="size-5" /></Button>
	</div>
{/if}

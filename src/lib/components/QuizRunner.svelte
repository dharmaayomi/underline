<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';
	import Volume2 from '@lucide/svelte/icons/volume-2';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Trophy from '@lucide/svelte/icons/trophy';
	import { onMount } from 'svelte';
	import { Button } from '#lib/components/ui/button';
	import { Progress } from '#lib/components/ui/progress';
	import { Badge } from '#lib/components/ui/badge';
	import MicButton from '#lib/components/MicButton.svelte';
	import Ring from '#lib/components/Ring.svelte';
	import { speak } from '#lib/speech.svelte';
	import { matchSpoken } from '#lib/text';
	import type { Question } from '#lib/types';
	import { cn } from '#lib/utils';

	let { questions, retryBase }: { questions: Question[]; retryBase: string } = $props();

	let index = $state(0);
	let picked = $state<number | null>(null);
	let flipped = $state(false);
	let log = $state<{ q: Question; correct: boolean; chosen: string }[]>([]);
	let heard = $state('');
	let startedAt = 0;

	const q = $derived(questions[index]);
	const finished = $derived(index >= questions.length);
	const score = $derived(log.filter((l) => l.correct).length);
	const missed = $derived(log.filter((l) => !l.correct));
	const LETTERS = ['A', 'B', 'C', 'D'];

	onMount(() => (startedAt = performance.now()));

	function choose(i: number) {
		if (picked !== null || !q) return;
		picked = i;
		flipped = true;
		const correct = i === q.answer;
		const ms = Math.round(performance.now() - startedAt);
		log.push({ q, correct, chosen: q.options[i] });
		navigator.vibrate?.(correct ? 18 : [40, 40, 40]);
		void fetch('/api/attempts', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ cardId: q.cardId, correct, chosen: q.options[i], mode: q.mode, ms })
		});
	}

	function next() {
		index += 1;
		picked = null;
		flipped = false;
		heard = '';
		startedAt = performance.now();
	}

	function onkeydown(e: KeyboardEvent) {
		if (finished || !q) return;
		if (e.target instanceof HTMLElement && e.target.closest('button, a, input, textarea, select')) return;
		const k = e.key.toLowerCase();
		const map: Record<string, number> = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: 1, c: 2, d: 3 };
		if (picked === null && k in map && map[k] < q.options.length) {
			e.preventDefault();
			choose(map[k]);
		} else if (picked !== null && (k === 'enter' || k === ' ' || k === 'arrowright')) {
			e.preventDefault();
			next();
		}
	}

	function onVoice(t: string) {
		heard = t;
		if (!q) return;
		if (picked !== null) {
			if (/\b(next|continue|okay|ok|go)\b/i.test(t)) next();
			return;
		}
		const i = matchSpoken(t, q.options);
		if (i !== null) choose(i);
	}
</script>

<svelte:window {onkeydown} />

{#if !finished && q}
	<div class="space-y-5">
		<div class="flex items-center gap-3">
			<Progress value={index} max={questions.length} class="flex-1" />
			<span class="text-xs font-medium text-muted-foreground tabular-nums">{index + 1}/{questions.length}</span>
		</div>

		{#key index}
			<div class="animate-float-in relative [perspective:1000px]">
				<div class={['relative grid transition-transform duration-500 [transform-style:preserve-3d] motion-reduce:transition-none', { flipped }]}>
				<div class="col-start-1 row-start-1 flex min-h-60 flex-col rounded-3xl bg-primary p-6 text-primary-foreground [backface-visibility:hidden] sm:p-8" style="background-image: radial-gradient(ellipse at top right, color-mix(in oklab, var(--secondary) 55%, transparent), transparent 42%);" inert={flipped} aria-hidden={flipped}>
				<div class="mb-3 flex items-center gap-2">
					<Badge class="border-transparent bg-secondary font-bold text-secondary-foreground">{q.mode === 'meaning' ? 'WORD → MEANING' : 'MEANING → WORD'}</Badge>
					{#if q.phonetic && q.mode === 'meaning'}<span class="text-xs text-primary-foreground/80">{q.phonetic}</span>{/if}
				</div>
				{#if q.mode === 'meaning'}
					<div class="flex flex-1 items-center gap-3 py-4">
						<h2 class="font-display text-4xl font-bold sm:text-5xl">{q.word}</h2>
						<Button variant="ghost" size="icon" class="rounded-full text-primary-foreground" onclick={() => speak(q.word)} aria-label="Pronounce">
							<Volume2 class="size-5" />
						</Button>
					</div>
				{:else}
					<div class="flex flex-1 items-center py-4"><h2 class="font-display text-xl leading-snug font-bold sm:text-2xl">{q.prompt}</h2></div>
				{/if}
				{#if q.hint}
					<p class="mt-4 border-l-2 border-primary-foreground/50 pl-3 text-sm text-primary-foreground/80 italic">“{q.hint}”</p>
				{/if}
				<p class="mt-auto pt-4 text-xs text-primary-foreground/80">{picked === null ? 'Choose an answer to reveal the card' : 'Tap the card to flip'}</p>
				</div>
				<div class="col-start-1 row-start-1 flex min-h-56 flex-col rounded-3xl border bg-secondary p-6 text-secondary-foreground [backface-visibility:hidden] [transform:rotateY(180deg)] sm:p-8" inert={!flipped} aria-hidden={!flipped}>
					<p class="text-sm font-bold">{picked === q.answer ? 'Correct!' : 'Not quite'}</p>
					<p class="mt-4 break-words font-display text-3xl font-bold sm:text-4xl">{q.word}</p>
					<p class="mt-3 text-sm leading-relaxed">{q.definition}</p>
					{#if q.example}<p class="mt-2 text-sm">e.g. “{q.example}”</p>{/if}
					{#if q.sentence && q.mode === 'word'}<p class="mt-2 text-sm italic">From your book: “{q.sentence}”</p>{/if}
					<p class="mt-auto pt-4 text-xs">Tap the card to flip back</p>
				</div>
				</div>
				{#if picked !== null}
					<button type="button" class="absolute inset-0 rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring" aria-label={flipped ? 'Show question' : 'Show answer'} onclick={() => (flipped = !flipped)}></button>
				{/if}
			</div>
			<p class="sr-only" aria-live="polite">{picked !== null ? `${picked === q.answer ? 'Correct' : 'Not quite'}. ${q.word}: ${q.definition}` : ''}</p>
		{/key}

		<div class="grid gap-3">
			{#each q.options as opt, i (index + '-' + i)}
				{const isAnswer = $derived(i === q.answer)}
				{const isPicked = $derived(i === picked)}
				<button
					class={cn(
						'group flex items-start gap-3 rounded-2xl border bg-card/60 p-4 text-left transition-all',
						picked === null && 'hover:-translate-y-0.5 hover:border-brand/70 hover:bg-brand/5',
						picked !== null && isAnswer && 'border-secondary bg-secondary text-secondary-foreground',
						picked !== null && isPicked && !isAnswer && 'animate-shake glow-red border-destructive bg-destructive/10',
						picked !== null && !isAnswer && !isPicked && 'opacity-45'
					)}
					disabled={picked !== null}
					onclick={() => choose(i)}
				>
					<span
						class={cn(
							'grid size-7 shrink-0 place-items-center rounded-lg border text-xs font-bold',
							picked !== null && isAnswer ? 'border-secondary-foreground bg-secondary-foreground text-secondary' : picked !== null && isPicked ? 'border-destructive bg-destructive text-destructive-foreground' : 'border-border text-muted-foreground group-hover:border-brand group-hover:text-brand'
						)}
					>
						{#if picked !== null && isAnswer}<Check class="size-4" />{:else if picked !== null && isPicked}<X class="size-4" />{:else}{LETTERS[i]}{/if}
					</span>
					<span class={cn('pt-0.5', q.mode === 'word' ? 'font-display text-lg font-semibold' : 'text-sm leading-relaxed')}>{opt}</span>
				</button>
			{/each}
		</div>

		<div class="flex items-center justify-between gap-3">
			<div class="flex items-center gap-3">
				<MicButton onresult={onVoice} oninterim={(t) => (heard = t)} title="Answer by voice: say A–D or the answer" />
				<span class="text-xs text-muted-foreground">
					{#if heard}Heard: <span class="text-foreground">“{heard}”</span>{:else}Say “B” or the answer · keys 1–4{/if}
				</span>
			</div>
			{#if picked !== null}
				<Button variant="neon" onclick={next}>{index + 1 === questions.length ? 'See results' : 'Next'} <ArrowRight class="size-4" /></Button>
			{/if}
		</div>

	</div>
{:else}
	<div class="animate-float-in space-y-6 text-center">
		<div class="glass glow-green mx-auto flex max-w-md flex-col items-center gap-4 rounded-3xl border p-8">
			<Trophy class="size-8 text-lime" />
			<Ring value={(score / Math.max(1, log.length)) * 100} size={150} label="score" />
			<p class="font-display text-xl font-semibold">{score} of {log.length} correct</p>
			<p class="text-sm text-muted-foreground">
				{#if missed.length === 0}Flawless. These words moved up a level.{:else}{missed.length} word{missed.length > 1 ? 's' : ''} to review. They’ll come back sooner.{/if}
			</p>
			<div class="flex flex-wrap justify-center gap-2">
				{#if missed.length}
					<Button variant="neon" href="{retryBase}&ids={missed.map((m) => m.q.cardId).join(',')}"><RotateCcw class="size-4" /> Retry missed</Button>
				{/if}
				<Button variant="outline" href="/quiz">New quiz</Button>
				<Button variant="ghost" href="/stats">Analytics</Button>
			</div>
		</div>
		{#if missed.length}
			<div class="mx-auto max-w-md space-y-2 text-left">
				<h3 class="text-sm font-semibold text-muted-foreground uppercase">Review these</h3>
				{#each missed as m (m.q.cardId + m.chosen)}
					<div class="rounded-2xl border bg-card/60 p-4">
						<div class="flex items-center gap-2">
							<span class="font-display text-lg font-semibold text-brand">{m.q.word}</span>
							<Button variant="ghost" size="icon" class="size-7 text-muted-foreground hover:text-brand" onclick={() => speak(m.q.word)} aria-label="Pronounce"><Volume2 class="size-4" /></Button>
						</div>
						<p class="text-sm">{m.q.definition}</p>
						<p class="mt-1 text-xs text-destructive">You picked: {m.chosen}</p>
					</div>
				{/each}
			</div>
		{/if}
	</div>
{/if}

<style>
	.flipped { transform: rotateY(180deg); }
</style>

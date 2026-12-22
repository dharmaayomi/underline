<script lang="ts">
	import ScanText from '@lucide/svelte/icons/scan-text';
	import Flame from '@lucide/svelte/icons/flame';
	import Target from '@lucide/svelte/icons/target';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Layers from '@lucide/svelte/icons/layers';
	import { enhance } from '$app/forms';
	import { fromAction } from 'svelte/attachments';
	import { Button } from '#lib/components/ui/button';
	import { cn } from '#lib/utils';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const hour = new Date().getHours();
	const greet = hour < 11 ? 'Good morning' : hour < 16 ? 'Good afternoon' : 'Good evening';
	const first = $derived(data.user.name.split(' ')[0]);
	// blue, neon, navy, matching the Books page covers
	const shelf = [
		{ color: 'bg-primary text-primary-foreground', height: 'h-40' },
		{ color: 'bg-accent text-accent-foreground', height: 'h-32' },
		{ color: 'bg-slate-950 text-accent', height: 'h-36' }
	];
	const tiles = $derived([
		{ label: 'Words', value: data.stats.words, icon: Layers, tone: 'text-brand' },
		{ label: 'Mastered', value: data.stats.mastered, icon: Sparkles, tone: 'text-lime' },
		{ label: 'Accuracy', value: data.stats.accuracy === null ? '–' : `${data.stats.accuracy}%`, icon: Target, tone: 'text-brand' },
		{ label: 'Day streak', value: data.stats.streak, icon: Flame, tone: 'text-lime' }
	]);
</script>

<svelte:head><title>Underline</title></svelte:head>

<section class="animate-float-in relative overflow-hidden rounded-3xl bg-[#123ecf] p-6 text-white sm:p-8" style="background-image: radial-gradient(ellipse at top right, #b6f500 0%, transparent 38%), linear-gradient(160deg, #1e4dff 15%, #102675 100%);">
	<p class="text-sm font-semibold">{greet}, {first}</p>
	{#if data.stats.words === 0}
		<h1 class="mt-4 text-3xl font-bold sm:text-4xl">Turn your <span class="text-[#c3ff00]">underlines</span> into memory.</h1>
		<p class="mt-2 max-w-md text-sm text-white/90">Snap a page you marked, or type/say the words. We fetch the meaning and quiz you with 4 options.</p>
		<div class="mt-6 flex flex-wrap gap-2">
			<Button variant="neon" size="lg" href="/scan"><ScanText class="size-5" /> Scan a page</Button>
			<form method="POST" action="?/seedDemo" {@attach fromAction(enhance)}>
				<Button type="submit" variant="outline" size="lg" class="text-slate-900"><Sparkles class="size-5" /> Try the demo book</Button>
			</form>
		</div>
	{:else}
		<h1 class="mt-5 font-bold">
			{#if data.stats.due > 0}
				<span class="block text-7xl leading-none tracking-tight text-[#c3ff00] sm:text-8xl">{data.stats.due}</span>
				<span class="block text-2xl sm:text-3xl">word{data.stats.due > 1 ? 's' : ''} ready for review</span>
			{:else}
				<span class="block text-3xl sm:text-4xl">All caught up <span class="text-[#c3ff00]">✦</span></span>
			{/if}
		</h1>
		<p class="mt-2 text-sm text-white/90">{data.stats.due > 0 ? 'A quick 10-question round keeps them fresh.' : 'Nothing due. Add new words or do a bonus round.'}</p>
		<div class="mt-5 flex gap-2">
			<Button variant="neon" size="lg" class="flex-1 rounded-full bg-[#c3ff00] text-slate-950" href="/quiz?go=1&n=10">Start review</Button>
			<Button variant="outline" size="icon" class="size-11 shrink-0 rounded-full border-0 bg-white text-slate-900" href="/scan" aria-label="Scan a page"><ScanText class="size-5" /></Button>
		</div>
	{/if}
</section>

<section class="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
	{#each tiles as t (t.label)}
		{const Icon = $derived(t.icon)}
		<div class="glass rounded-2xl border p-4">
			<Icon class="size-4 {t.tone}" />
			<div class="mt-2 font-display text-2xl font-bold">{t.value}</div>
			<div class="text-xs text-muted-foreground">{t.label}</div>
		</div>
	{/each}
</section>

{#if data.books.length}
	<section class="mt-8">
		<div class="mb-3 flex items-center justify-between">
			<h2 class="text-lg font-bold">On your shelf</h2>
			<a href="/books" class="text-sm font-semibold text-brand underline">All {data.books.length} books</a>
		</div>
		<!-- books standing on a shelf: varied heights, dark spine on the left, wooden plank below -->
		<div class="grid grid-cols-3 items-end gap-2 px-2">
			{#each data.books.slice(0, 3) as b, i (b.id)}
				<a
					href="/books/{b.id}"
					class={cn('flex flex-col rounded-[4px_14px_2px_2px] border-l-[6px] border-l-black/30 p-2.5 transition hover:-translate-y-1', shelf[i].color, shelf[i].height)}
				>
					<span class="text-[11px] font-extrabold">{b.due ? `${b.due} due` : `${b.mastered}/${b.total}`}</span>
					<span class="mt-auto line-clamp-3 font-serif capitalize text-sm leading-tight font-bold [overflow-wrap:anywhere] sm:text-base">{b.title}</span>
				</a>
			{/each}
		</div>
		<div class="h-2.5 rounded-sm bg-[#c8b896] shadow-md"></div>
	</section>
{/if}

{#if data.recent.length}
	<section class="mt-8">
		<h2 class="mb-3 text-lg font-bold">Recently underlined</h2>
		<div class="flex flex-wrap gap-x-4 gap-y-3 rounded-[6px_16px_16px_6px] border-l-8 border-l-slate-950 bg-card p-4 shadow-sm">
			{#each data.recent as w (w.id)}
				<a href="/books/{w.bookId}" class="font-serif text-lg underline decoration-lime decoration-[3px] underline-offset-4 transition hover:text-brand" title={w.definition}>{w.word}</a>
			{/each}
		</div>
	</section>
{/if}

<script lang="ts">
	import ScanText from '@lucide/svelte/icons/scan-text';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Flame from '@lucide/svelte/icons/flame';
	import Target from '@lucide/svelte/icons/target';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Layers from '@lucide/svelte/icons/layers';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import { enhance } from '$app/forms';
	import { fromAction } from 'svelte/attachments';
	import { Button } from '#lib/components/ui/button';
	import { Progress } from '#lib/components/ui/progress';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const hour = new Date().getHours();
	const greet = hour < 11 ? 'Good morning' : hour < 16 ? 'Good afternoon' : 'Good evening';
	const first = $derived(data.user.name.split(' ')[0]);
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
			<h2 class="text-lg font-semibold">Your books</h2>
			<a href="/books" class="text-sm text-brand hover:underline">All books</a>
		</div>
		<div class="grid gap-3 sm:grid-cols-2">
			{#each data.books.slice(0, 4) as b (b.id)}
				<a href="/books/{b.id}" class="group glass rounded-2xl border p-4 transition hover:-translate-y-0.5 hover:border-brand/60">
					<div class="flex items-start justify-between gap-3">
						<div class="min-w-0">
							<div class="flex items-center gap-2"><BookOpen class="size-4 shrink-0 text-brand" /><h3 class="truncate font-semibold">{b.title}</h3></div>
							{#if b.author}<p class="mt-0.5 truncate text-xs text-muted-foreground">{b.author}</p>{/if}
						</div>
						{#if b.due}<span class="rounded-full bg-lime px-2 py-0.5 text-[11px] font-semibold text-lime-foreground">{b.due} due</span>{/if}
					</div>
					<Progress value={b.mastered} max={b.total || 1} class="mt-4" />
					<div class="mt-2 flex justify-between text-xs text-muted-foreground"><span>{b.mastered}/{b.total} mastered</span><ArrowRight class="size-4 transition group-hover:translate-x-0.5 group-hover:text-brand" /></div>
				</a>
			{/each}
		</div>
	</section>
{/if}

{#if data.recent.length}
	<section class="mt-8">
		<h2 class="mb-3 text-lg font-semibold">Recently underlined</h2>
		<div class="flex flex-wrap gap-2">
			{#each data.recent as w (w.id)}
				<a href="/books/{w.bookId}" class="rounded-full border bg-card/60 px-3 py-1.5 text-sm transition hover:border-brand/60 hover:text-brand" title={w.definition}>{w.word}</a>
			{/each}
		</div>
	</section>
{/if}

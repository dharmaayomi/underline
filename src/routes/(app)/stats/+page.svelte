<script lang="ts">
	import Lightbulb from '@lucide/svelte/icons/lightbulb';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import X from '@lucide/svelte/icons/x';
	import Check from '@lucide/svelte/icons/check';
	import Flame from '@lucide/svelte/icons/flame';
	import Shuffle from '@lucide/svelte/icons/shuffle';
	import Brain from '@lucide/svelte/icons/brain';
	import { Button } from '#lib/components/ui/button';
	import { Progress } from '#lib/components/ui/progress';
	import Ring from '#lib/components/Ring.svelte';
	import { cn } from '#lib/utils';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const a = $derived(data.a);
	const maxDay = $derived(Math.max(1, ...a.days.map((d) => d.right + d.wrong)));
	const maxLevel = $derived(Math.max(1, ...a.levels));
	const tone = {
		blue: 'border-transparent bg-primary text-primary-foreground',
		green: 'border-transparent bg-accent text-accent-foreground',
		amber: 'border-warning/40 bg-warning/15',
		red: 'border-destructive/40 bg-destructive/10'
	};
	const levelNames = ['New', 'Learning', 'Familiar', 'Strong', 'Mastered'];
</script>

<svelte:head><title>Analytics · Underline</title></svelte:head>

<h1 class="text-2xl font-bold">Analytics</h1>

<section class="mt-5 grid gap-3 sm:grid-cols-[auto_1fr]">
	<!-- ring gradient runs white→lime here, since its usual blue start would vanish on the blue card -->
	<div class="flex items-center justify-center gap-5 rounded-3xl bg-primary p-5 text-primary-foreground" style="--brand: #fff">
		<Ring value={a.accuracy} size={140} />
		<div>
			<p class="font-display text-xl font-bold text-accent">Accuracy</p>
			<p class="mt-1 text-sm opacity-80">From {a.right + a.wrong} answer{a.right + a.wrong === 1 ? '' : 's'}.</p>
		</div>
	</div>
	<div class="grid grid-cols-4 gap-2 sm:grid-cols-2 sm:gap-3">
		<div class="rounded-2xl bg-accent p-3 text-center text-accent-foreground"><Check class="mx-auto size-4" /><div class="font-display text-2xl font-bold">{a.right}</div><div class="text-[11px] font-semibold">Right</div></div>
		<div class="glass rounded-2xl border p-3 text-center"><X class="mx-auto size-4 text-destructive" /><div class="font-display text-2xl font-bold">{a.wrong}</div><div class="text-[11px] text-muted-foreground">Wrong</div></div>
		<div class="rounded-2xl bg-primary p-3 text-center text-primary-foreground"><Flame class="mx-auto size-4 text-accent" /><div class="font-display text-2xl font-bold">{a.streak}</div><div class="text-[11px] font-semibold">Streak</div></div>
		<div class="glass rounded-2xl border p-3 text-center"><Brain class="mx-auto size-4 text-brand" /><div class="font-display text-2xl font-bold">{a.mastered}<span class="text-sm text-muted-foreground">/{a.words}</span></div><div class="text-[11px] text-muted-foreground">Mastered</div></div>
	</div>
</section>

<!-- what to improve -->
<section class="mt-8">
	<h2 class="mb-3 flex items-center gap-2 text-lg font-semibold"><Lightbulb class="size-5 text-lime" /> What you should improve</h2>
	<div class="grid gap-3">
		{#each a.tips as t (t.title)}
			<div class={cn('animate-float-in flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center', tone[t.tone])}>
				<div class="flex-1">
					<p class="font-semibold">{t.title}</p>
					<p class="mt-0.5 text-sm opacity-80">{t.body}</p>
				</div>
				{#if t.href}<Button variant={t.tone === 'blue' ? 'neon' : t.tone === 'green' ? 'default' : 'outline'} size="sm" href={t.href}>{t.cta ?? 'Go'} <ArrowRight class="size-3.5" /></Button>{/if}
			</div>
		{:else}
			<p class="text-sm text-muted-foreground">Looking good, nothing urgent. Keep the streak going.</p>
		{/each}
	</div>
</section>

<!-- 14 days -->
<section class="glass mt-8 rounded-3xl border p-5">
	<div class="mb-4 flex items-center justify-between">
		<h2 class="font-semibold">Last 14 days</h2>
		<div class="flex gap-3 text-xs text-muted-foreground"><span class="flex items-center gap-1"><span class="size-2 rounded-full bg-lime"></span>right</span><span class="flex items-center gap-1"><span class="size-2 rounded-full bg-destructive"></span>wrong</span></div>
	</div>
	<div class="flex h-36 items-end gap-1.5">
		{#each a.days as d (d.key)}
			<div class="flex h-full flex-1 flex-col items-center justify-end gap-1" title="{d.key}: {d.right} right, {d.wrong} wrong">
				<div class="flex w-full flex-col-reverse overflow-hidden rounded-md" style="height:{((d.right + d.wrong) / maxDay) * 100}%">
					<div class="bg-lime" style="flex:{d.right}"></div>
					<div class="bg-destructive" style="flex:{d.wrong}"></div>
				</div>
				<span class="text-[10px] text-muted-foreground">{d.label}</span>
			</div>
		{/each}
	</div>
</section>

<section class="mt-6 grid gap-3 sm:grid-cols-2">
	<div class="glass rounded-3xl border p-5">
		<h2 class="mb-4 font-semibold">By question type</h2>
		<div class="space-y-4 text-sm">
			<div><div class="mb-1 flex justify-between"><span>Word → Meaning</span><span class="text-muted-foreground">{a.modes.meaning.accuracy}% · {a.modes.meaning.total}</span></div><Progress value={a.modes.meaning.accuracy} /></div>
			<div><div class="mb-1 flex justify-between"><span>Meaning → Word</span><span class="text-muted-foreground">{a.modes.word.accuracy}% · {a.modes.word.total}</span></div><Progress value={a.modes.word.accuracy} /></div>
		</div>
		{#if a.speed.right || a.speed.wrong}
			<p class="mt-4 text-xs text-muted-foreground">Avg time: {(a.speed.right / 1000).toFixed(1)}s when right · {(a.speed.wrong / 1000).toFixed(1)}s when wrong</p>
		{/if}
	</div>
	<div class="glass rounded-3xl border p-5">
		<h2 class="mb-4 font-semibold">Memory levels</h2>
		<div class="space-y-2">
			{#each a.levels as count, i (i)}
				<div class="flex items-center gap-2 text-xs">
					<span class="w-16 text-muted-foreground">{levelNames[i]}</span>
					<div class="h-2.5 flex-1 overflow-hidden rounded-full bg-muted"><div class={cn('h-full rounded-full', i >= 3 ? 'bg-lime' : 'bg-brand')} style="width:{(count / maxLevel) * 100}%"></div></div>
					<span class="w-6 text-right tabular-nums">{count}</span>
				</div>
			{/each}
		</div>
	</div>
</section>

<section class="mt-6 grid gap-3 sm:grid-cols-2">
	<div class="glass rounded-3xl border p-5">
		<div class="mb-3 flex items-center justify-between">
			<h2 class="font-semibold">Most missed words</h2>
			{#if a.missed.length}<Button size="sm" variant="neon" href="/quiz?go=1&ids={a.missed.map((m) => m.id).join(',')}">Drill</Button>{/if}
		</div>
		<div class="space-y-2">
			{#each a.missed as m (m.id)}
				<a href="/books/{m.bookId}" class="block rounded-xl border bg-card/50 p-3 transition hover:border-destructive/50">
					<div class="flex items-center justify-between"><span class="font-display font-semibold text-brand">{m.word}</span><span class="text-xs text-destructive">{m.wrong}✗ · {m.accuracy}%</span></div>
					<p class="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{m.definition}</p>
				</a>
			{:else}
				<p class="text-sm text-muted-foreground">No misses yet.</p>
			{/each}
		</div>
	</div>
	<div class="glass rounded-3xl border p-5">
		<h2 class="mb-3 flex items-center gap-2 font-semibold"><Shuffle class="size-4 text-brand" /> Words you mix up</h2>
		<div class="space-y-2">
			{#each a.confusions as c (c.word + c.with)}
				<div class="flex items-center justify-between rounded-xl border bg-card/50 p-3 text-sm">
					<span><span class="text-brand">{c.word}</span> <span class="text-muted-foreground">vs</span> <span class="rounded bg-lime px-1 text-lime-foreground">{c.with}</span></span>
					<span class="text-xs text-muted-foreground">{c.count}×</span>
				</div>
			{:else}
				<p class="text-sm text-muted-foreground">No confusions spotted yet.</p>
			{/each}
		</div>
		{#if a.perBook.length}
			<h2 class="mt-6 mb-3 font-semibold">By book</h2>
			<div class="space-y-3">
				{#each a.perBook as b (b.id)}
					<div class="text-sm">
						<div class="mb-1 flex justify-between"><span class="truncate">{b.title}</span><span class="text-xs text-muted-foreground">{b.attempts ? `${b.accuracy}% · ${b.wrong} wrong` : 'not quizzed'}</span></div>
						<Progress value={b.accuracy} />
					</div>
				{/each}
			</div>
		{/if}
	</div>
</section>

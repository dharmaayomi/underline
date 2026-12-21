<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import { enhance } from '$app/forms';
	import { fromAction } from 'svelte/attachments';
	import { Button } from '#lib/components/ui/button';
	import { Input } from '#lib/components/ui/input';
	import MicButton from '#lib/components/MicButton.svelte';
	import ConfirmDelete from '#lib/components/ConfirmDelete.svelte';
	import { cn } from '#lib/utils';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let title = $state('');
	let author = $state('');
	let adding = $state(false);
	let confirmOpen = $state(false);
	let pending = $state({ id: '', title: '' });
	let q = $state('');
	let filter = $state<'All' | 'Mastered'>('All');
	const isMastered = (b: PageData['books'][number]) => b.total > 0 && b.mastered === b.total;
	const shown = $derived(
		data.books.filter((b) => `${b.title} ${b.author ?? ''}`.toLowerCase().includes(q.toLowerCase()) && (filter === 'All' || isMastered(b)))
	);
	// blue, neon, navy, white, cycled per card
	const colors = ['bg-primary text-primary-foreground', 'bg-accent text-accent-foreground', 'bg-slate-950 text-accent', 'bg-muted text-brand'];
</script>

<svelte:head><title>Books · Underline</title></svelte:head>

<div class="flex items-center justify-between">
	<div>
		<h1 class="text-3xl font-bold">Books</h1>
		<p class="text-sm text-muted-foreground">{data.books.length} decks · {data.books.reduce((n, b) => n + b.mastered, 0)} words mastered</p>
	</div>
	<Button class="h-11 rounded-full px-5 font-bold" onclick={() => (adding = !adding)}>{#if adding}Cancel{:else}<Plus class="size-4" /> Add{/if}</Button>
</div>

{#if adding}
	<form method="POST" action="?/create" {@attach fromAction(enhance)} class="mt-4 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
		<div class="flex gap-2">
			<Input name="title" bind:value={title} placeholder="Book title" required class="h-11 rounded-2xl border-0 bg-muted" />
			<MicButton onresult={(t) => (title = t)} title="Say the title" />
		</div>
		<Input name="author" bind:value={author} placeholder="Author (optional)" class="h-11 rounded-2xl border-0 bg-muted" />
		<Button type="submit" variant="neon" class="h-11 rounded-full px-5 font-bold">Save</Button>
	</form>
{/if}
{#if form && 'error' in form && form.error}<p class="mt-2 text-sm text-destructive">{form.error}</p>{/if}

<Input bind:value={q} placeholder="Search title or author" aria-label="Search books" class="mt-4 h-11 rounded-2xl border-0 bg-muted" />

<div class="mt-3 flex gap-2">
	{#each ['All', 'Mastered'] as const as f (f)}
		<button
			class={cn('h-10 rounded-full px-4 text-sm font-extrabold transition', filter === f ? 'bg-slate-950 text-accent' : 'bg-muted text-foreground')}
			aria-pressed={filter === f}
			onclick={() => (filter = f)}>{f}</button
		>
	{/each}
</div>

{#if data.books.length === 0}
	<div class="mt-10 text-center text-muted-foreground">
		<BookOpen class="mx-auto size-10 text-brand/60" />
		<p class="mt-3">No books yet. Add the one you’re reading.</p>
	</div>
{:else}
	<div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
		{#each shown as b, i (b.id)}
			<div class={cn('group relative h-48 overflow-hidden rounded-[8px_22px_22px_8px] border-l-8 border-l-black/35 transition hover:brightness-105', colors[i % 4])}>
				<a href="/books/{b.id}" class="flex h-full flex-col p-3.5">
					<span class="text-[11px] font-extrabold">{b.total === 0 ? 'NEW' : isMastered(b) ? '✓ MASTERED' : `${b.mastered}/${b.total} mastered`}</span>
					<span class="mt-auto line-clamp-3 font-display text-[17px] leading-tight font-extrabold">{b.title}</span>
					{#if b.author}<span class="mt-1 truncate text-[11px] font-semibold">{b.author}</span>{/if}
					<span class="mt-2.5 block h-1.5 w-full rounded-full bg-[rgba(127,137,180,.4)]"><span class="block h-full rounded-full bg-current" style="width:{b.total ? (b.mastered / b.total) * 100 : 0}%"></span></span>
				</a>
				<Button
					variant="ghost"
					size="icon"
					class="absolute top-1 right-1 text-current opacity-0 transition group-hover:opacity-100 hover:bg-black/10 focus-visible:opacity-100"
					aria-label="Delete book"
					onclick={() => ((pending = { id: b.id, title: b.title }), (confirmOpen = true))}><Trash2 class="size-4" /></Button
				>
			</div>
		{:else}
			<p class="col-span-full text-center text-sm text-muted-foreground">No books match.</p>
		{/each}
	</div>
{/if}

<ConfirmDelete bind:open={confirmOpen} action="?/delete" id={pending.id} title="Delete “{pending.title}”?" description="This removes the book and all its words. You can’t undo this." />

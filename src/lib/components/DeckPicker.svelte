<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import * as Drawer from '#lib/components/ui/drawer';
	import { Input } from '#lib/components/ui/input';
	import { cn } from '#lib/utils';

	interface Props {
		books: { id: string; title: string; ready: number; due?: number }[];
		/** cards with a meaning across all books */
		totalReady: number;
		/** '' = all books */
		bookId: string;
		onpick?: (id: string) => void;
	}
	let { books, totalReady, bookId = $bindable(), onpick }: Props = $props();

	let open = $state(false);
	let q = $state('');
	const shown = $derived(books.filter((b) => b.title.toLowerCase().includes(q.toLowerCase())));
	const current = $derived(books.find((b) => b.id === bookId));
	const pick = (id: string) => {
		bookId = id;
		open = false;
		onpick?.(id);
	};
</script>

<Drawer.Root bind:open>
	<Drawer.Trigger type="button" class="flex w-full items-center justify-between gap-3 rounded-2xl bg-primary p-4 text-left text-primary-foreground">
		<span class="min-w-0">
			<span class="block truncate font-semibold capitalize">{current?.title ?? 'Mix · all books'}</span>
			<span class="text-xs opacity-80">{current?.ready ?? totalReady} cards</span>
		</span>
		<ChevronDown class="size-5 shrink-0 text-accent" />
	</Drawer.Trigger>
	<Drawer.Content class="max-h-[85dvh]">
		<Drawer.Header class="text-left">
			<Drawer.Title class="font-display text-xl font-bold">Choose a deck</Drawer.Title>
		</Drawer.Header>
		<div class="px-4">
			<Input bind:value={q} placeholder="Search {books.length} books" aria-label="Search books" class="h-11 rounded-2xl border-0 bg-muted" />
		</div>
		<!-- pt-1 so the selected row's ring isn't clipped by the scroll edge -->
		<div class="mt-2 min-h-0 space-y-2 overflow-y-auto px-4 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))]">
			{#if !q}
				<button type="button" onclick={() => pick('')} class={cn('flex w-full items-center justify-between rounded-2xl p-3 text-left transition', bookId === '' ? 'bg-brand/10 ring-2 ring-brand' : 'bg-muted')}>
					<span><span class="block font-semibold">Mix · all books</span><span class="text-xs text-muted-foreground">{totalReady} cards</span></span>
					<span class="rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-accent-foreground">All</span>
				</button>
			{/if}
			{#each shown as b (b.id)}
				<button type="button" disabled={b.ready === 0} onclick={() => pick(b.id)} class={cn('flex w-full items-center justify-between gap-3 rounded-2xl p-3 text-left transition disabled:opacity-50', bookId === b.id ? 'bg-brand/10 ring-2 ring-brand' : 'bg-muted')}>
					<span class="min-w-0"><span class="block truncate font-semibold capitalize">{b.title}</span><span class="text-xs text-muted-foreground">{b.ready} cards</span></span>
					{#if b.due}<span class="shrink-0 rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-accent-foreground">{b.due} due</span>{/if}
				</button>
			{:else}
				<p class="py-6 text-center text-sm text-muted-foreground">No books match.</p>
			{/each}
		</div>
	</Drawer.Content>
</Drawer.Root>

<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import { enhance } from '$app/forms';
	import { fromAction } from 'svelte/attachments';
	import { Button } from '#lib/components/ui/button';
	import { Input } from '#lib/components/ui/input';
	import { Progress } from '#lib/components/ui/progress';
	import { Badge } from '#lib/components/ui/badge';
	import MicButton from '#lib/components/MicButton.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let title = $state('');
	let author = $state('');
</script>

<svelte:head><title>Books · Underline</title></svelte:head>

<h1 class="text-2xl font-bold">Books</h1>
<p class="mt-1 text-sm text-muted-foreground">Each book is its own flashcard deck.</p>

<form method="POST" action="?/create" {@attach fromAction(enhance)} class="glass mt-5 grid gap-3 rounded-2xl border p-4 sm:grid-cols-[1fr_1fr_auto]">
	<div class="flex gap-2">
		<Input name="title" bind:value={title} placeholder="Book title" required />
		<MicButton onresult={(t) => (title = t)} title="Say the title" />
	</div>
	<Input name="author" bind:value={author} placeholder="Author (optional)" />
	<Button type="submit" variant="neon"><Plus class="size-4" /> Add book</Button>
	{#if form && 'error' in form && form.error}<p class="text-sm text-destructive sm:col-span-3">{form.error}</p>{/if}
</form>

{#if data.books.length === 0}
	<div class="mt-10 text-center text-muted-foreground">
		<BookOpen class="mx-auto size-10 text-brand/60" />
		<p class="mt-3">No books yet. Add the one you’re reading.</p>
	</div>
{:else}
	<div class="mt-6 grid gap-3 sm:grid-cols-2">
		{#each data.books as b (b.id)}
			<div class="glass group relative flex overflow-hidden rounded-2xl border transition hover:border-brand/60">
				<a href="/books/{b.id}" class="flex-1 p-4">
					<h3 class="font-semibold">{b.title}</h3>
					{#if b.author}<p class="text-xs text-muted-foreground">{b.author}</p>{/if}
					<div class="mt-3 flex flex-wrap gap-1.5">
						<Badge variant="outline">{b.total} words</Badge>
						<Badge variant="green">{b.mastered} mastered</Badge>
						{#if b.accuracy !== null}<Badge>{b.accuracy}% acc</Badge>{/if}
					</div>
					<Progress value={b.mastered} max={b.total || 1} class="mt-3" />
				</a>
				<form
					method="POST"
					action="?/delete"
					class="absolute top-2 right-2 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100"
					{@attach fromAction(enhance, () => ({ cancel }) => {
						if (!confirm(`Delete “${b.title}” and all its words?`)) cancel();
					})}
				>
					<input type="hidden" name="id" value={b.id} />
					<Button type="submit" variant="ghost" size="icon" aria-label="Delete book"><Trash2 class="size-4 text-destructive" /></Button>
				</form>
			</div>
		{/each}
	</div>
{/if}

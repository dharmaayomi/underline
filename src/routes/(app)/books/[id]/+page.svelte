<script lang="ts">
	import Brain from '@lucide/svelte/icons/brain';
	import Search from '@lucide/svelte/icons/search';
	import Volume2 from '@lucide/svelte/icons/volume-2';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Plus from '@lucide/svelte/icons/plus';
	import Wand from '@lucide/svelte/icons/wand-sparkles';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import ScanText from '@lucide/svelte/icons/scan-text';
	import Pencil from '@lucide/svelte/icons/pencil';
	import { enhance } from '$app/forms';
	import { fromAction } from 'svelte/attachments';
	import { Button } from '#lib/components/ui/button';
	import { Input } from '#lib/components/ui/input';
	import { Textarea } from '#lib/components/ui/textarea';
	import { Label } from '#lib/components/ui/label';
	import { Badge } from '#lib/components/ui/badge';
	import MicButton from '#lib/components/MicButton.svelte';
	import ConfirmDelete from '#lib/components/ConfirmDelete.svelte';
	import { speak } from '#lib/speech.svelte';
	import { cleanWord } from '#lib/text';
	import { cn } from '#lib/utils';
	import type { ActionData, PageData } from './$types';
	import type { Definition } from '#lib/server/dictionary';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let word = $state('');
	let definition = $state('');
	let partOfSpeech = $state('');
	let example = $state('');
	let phonetic = $state('');
	let sentence = $state('');
	let pageNo = $state('');
	let looking = $state(false);
	let notFound = $state(false);
	let meanings = $state<Definition[]>([]);
	let saving = $state(false);
	let filter = $state('');
	let editing = $state<string | null>(null);
	let confirmOpen = $state(false);
	let pending = $state({ id: '', word: '' });

	const shown = $derived(data.cards.filter((c) => !filter || c.word.toLowerCase().includes(filter.toLowerCase()) || c.definition.toLowerCase().includes(filter.toLowerCase())));
	const missingDefs = $derived(data.cards.filter((c) => !c.definition).length);

	async function lookupWord() {
		const w = cleanWord(word);
		if (!w) return;
		word = w;
		looking = true;
		notFound = false;
		meanings = [];
		definition = partOfSpeech = example = phonetic = '';
		let choices: Definition[] = [];
		try {
			const r = await fetch(`/api/define?word=${encodeURIComponent(w)}`);
			if (r.ok) choices = await r.json();
		} catch {
			// Let the user enter a meaning when the lookup is unavailable.
		} finally {
			looking = false;
		}
		if (cleanWord(word) !== w) return;
		meanings = choices;
		if (!choices.length) {
			notFound = true;
			return;
		}
		selectMeaning(choices[0]);
	}

	function selectMeaning(d: Definition) {
		definition = d.definition;
		partOfSpeech = d.partOfSpeech ?? '';
		example = d.example ?? '';
		phonetic = d.phonetic ?? '';
	}

	function reset() {
		word = definition = partOfSpeech = example = phonetic = sentence = '';
		meanings = [];
		notFound = false;
	}
</script>

<svelte:head><title>{data.book.title} · Underline</title></svelte:head>

<div class="flex flex-wrap items-end justify-between gap-3">
	<div>
		<h1 class="text-3xl font-bold">{data.book.title}</h1>
		{#if data.book.author}<p class="text-sm text-muted-foreground">{data.book.author}</p>{/if}
	</div>
	<div class="flex gap-2">
		<Button variant="outline" href="/scan?book={data.book.id}"><ScanText class="size-4" /> Scan</Button>
		<Button variant="neon" href="/quiz?go=1&book={data.book.id}" disabled={!data.cards.length}><Brain class="size-4" /> Quiz this book</Button>
	</div>
</div>

<!-- add word -->
<form
	method="POST"
	action="?/add"
	class="glass glow-blue mt-6 space-y-3 rounded-2xl border p-4"
	{@attach fromAction(enhance, () => () => {
		saving = true;
		return async ({ result, update }) => {
			saving = false;
			if (result.type === 'success') reset();
			await update({ reset: false });
		};
	})}
>
	<div class="flex items-center gap-2">
		<Input name="word" bind:value={word} placeholder="New word you underlined…" class="h-12 text-base" autocomplete="off" oninput={() => { meanings = []; definition = partOfSpeech = example = phonetic = ''; notFound = false; }} onkeydown={(e) => e.key === 'Enter' && !definition && (e.preventDefault(), lookupWord())} />
		<MicButton onresult={(t) => { word = cleanWord(t); lookupWord(); }} oninterim={(t) => (word = t)} title="Say the word" class="size-12" />
		<Button variant="secondary" class="h-12" onclick={lookupWord} disabled={!word || looking} aria-label="Look up meaning">
			{#if looking}<LoaderCircle class="size-4 animate-spin" />{:else}<Wand class="size-4" />{/if}
			<span class="hidden sm:inline">Look up</span>
		</Button>
	</div>

	{#if definition || notFound}
		<div class="animate-float-in space-y-3">
			{#if notFound}<p class="text-sm text-warning">No dictionary match. Type your own meaning below (or say it).</p>{/if}
			{#if meanings.length > 1}
				<div class="space-y-1.5">
					<Label for="meaning-choice">Choose a meaning</Label>
					<select id="meaning-choice" class="w-full rounded-md border bg-background p-2 text-sm" onchange={(e) => selectMeaning(meanings[Number(e.currentTarget.value)])}>
						{#each meanings as meaning, i (`${meaning.partOfSpeech}:${meaning.definition}`)}
							<option value={i}>{meaning.partOfSpeech ? `${meaning.partOfSpeech} · ` : ''}{meaning.definition}{meaning.word.toLowerCase() !== word.toLowerCase() ? ` (${meaning.word})` : ''}</option>
						{/each}
					</select>
				</div>
			{/if}
			<div class="space-y-1.5">
				<div class="flex items-center justify-between">
					<Label for="def">Meaning {#if partOfSpeech}<span class="ml-1 text-brand normal-case">· {partOfSpeech}</span>{/if} {#if phonetic}<span class="ml-1 normal-case">{phonetic}</span>{/if}</Label>
					<MicButton onresult={(t) => (definition = t)} title="Say the meaning" />
				</div>
				<Textarea id="def" name="definition" bind:value={definition} rows={2} />
			</div>
			<div class="grid gap-3 sm:grid-cols-[1fr_7rem]">
				<div class="space-y-1.5">
					<div class="flex items-center justify-between"><Label for="sen">Sentence from the book (optional)</Label><MicButton onresult={(t) => (sentence = t)} title="Read the sentence aloud" /></div>
					<Textarea id="sen" name="sentence" bind:value={sentence} rows={2} placeholder="Read it out loud with the mic…" />
				</div>
				<div class="space-y-1.5"><Label for="pg">Page</Label><Input id="pg" name="page" type="number" inputmode="numeric" bind:value={pageNo} /></div>
			</div>
			<input type="hidden" name="partOfSpeech" value={partOfSpeech} />
			<input type="hidden" name="example" value={example} />
			<input type="hidden" name="phonetic" value={phonetic} />
			<div class="flex justify-end gap-2">
				<Button variant="ghost" onclick={reset}>Cancel</Button>
				<Button type="submit" variant="neon" disabled={saving}><Plus class="size-4" /> Save card</Button>
			</div>
		</div>
	{/if}
	{#if form && 'error' in form && form.error}<p class="text-sm text-destructive">{form.error}</p>{/if}
	{#if form && 'added' in form && form.added}<p class="text-sm text-brand">Added “{form.added}”{form.missing ? ' (no meaning found, tap the pencil to add one)' : ''}</p>{/if}
</form>

<div class="mt-8 mb-3 flex items-center justify-between gap-3">
	<h2 class="text-lg font-semibold">{data.cards.length} cards {#if missingDefs}<Badge variant="amber" class="ml-1">{missingDefs} need a meaning</Badge>{/if}</h2>
	<div class="relative w-44">
		<Search class="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
		<Input bind:value={filter} placeholder="Filter" class="h-9 pl-8" />
	</div>
</div>

<div class="grid gap-3">
	{#each shown as c (c.id)}
		{const tries = $derived(c.right + c.wrong)}
		<article class="glass group rounded-2xl border p-4 transition hover:border-brand/50">
			<div class="flex items-start justify-between gap-3">
				<div class="min-w-0">
					<div class="flex flex-wrap items-center gap-2">
						<h3 class="font-display text-xl font-semibold text-brand">{c.word}</h3>
						<Button variant="ghost" size="icon" class="size-7 text-muted-foreground hover:text-brand" onclick={() => speak(c.word)} aria-label="Pronounce"><Volume2 class="size-4" /></Button>
						{#if c.partOfSpeech}<Badge variant="outline">{c.partOfSpeech}</Badge>{/if}
						{#if c.page}<span class="text-xs text-muted-foreground">p.{c.page}</span>{/if}
					</div>
					{#if editing === c.id}
						<form method="POST" action="?/update" class="mt-2 flex gap-2" {@attach fromAction(enhance, () => () => async ({ update }) => { editing = null; await update(); })}>
							<input type="hidden" name="id" value={c.id} />
							<Input name="definition" value={c.definition} class="h-9" />
							<Button type="submit" size="sm" variant="neon">Save</Button>
						</form>
					{:else}
						<p class={cn('mt-1 text-sm', !c.definition && 'text-warning italic')}>{c.definition || 'No meaning yet'}</p>
					{/if}
					{#if c.sentence}<p class="mt-2 border-l-2 border-lime/40 pl-3 text-xs text-muted-foreground italic">“{c.sentence}”</p>
					{:else if c.example}<p class="mt-2 text-xs text-muted-foreground">e.g. {c.example}</p>{/if}
				</div>
				<div class="flex shrink-0 flex-col items-end gap-2">
					<div class="flex gap-0.5" title="Level {c.box}/5">
						{#each [1, 2, 3, 4, 5] as lvl (lvl)}
							<span class={cn('h-1.5 w-3 rounded-full', lvl <= c.box ? (c.box >= 4 ? 'bg-lime' : 'bg-brand') : 'bg-muted')}></span>
						{/each}
					</div>
					{#if tries}<span class={cn('text-[11px]', c.wrong > c.right ? 'text-destructive' : 'text-muted-foreground')}>{c.right}✓ {c.wrong}✗</span>{/if}
					<div class="flex opacity-60 transition group-hover:opacity-100">
						<Button variant="ghost" size="sm" onclick={() => (editing = editing === c.id ? null : c.id)} aria-label="Edit meaning"><Pencil class="size-3.5" /></Button>
						<Button variant="ghost" size="sm" aria-label="Delete card" onclick={() => ((pending = { id: c.id, word: c.word }), (confirmOpen = true))}><Trash2 class="size-3.5 text-destructive" /></Button>
					</div>
				</div>
			</div>
		</article>
	{:else}
		<p class="py-10 text-center text-sm text-muted-foreground">{data.cards.length ? 'Nothing matches that filter.' : 'No words yet. Type, say, or scan the ones you underlined.'}</p>
	{/each}
</div>

<ConfirmDelete bind:open={confirmOpen} action="?/remove" id={pending.id} title="Remove “{pending.word}”?" description="This deletes the card from this book." />

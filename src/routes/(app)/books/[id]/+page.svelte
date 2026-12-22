<script lang="ts">
	import Brain from '@lucide/svelte/icons/brain';
	import Search from '@lucide/svelte/icons/search';
	import Volume2 from '@lucide/svelte/icons/volume-2';
	import X from '@lucide/svelte/icons/x';
	import Plus from '@lucide/svelte/icons/plus';
	import Wand from '@lucide/svelte/icons/wand-sparkles';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import ScanText from '@lucide/svelte/icons/scan-text';
	import Layers from '@lucide/svelte/icons/layers';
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

<!-- book cover: dark spine on the left, ribbon bookmark, page edges peeking out bottom-right -->
<header class="relative rounded-[8px_22px_22px_8px] border-l-14 border-l-black/25 bg-primary p-5 pr-14 text-primary-foreground shadow-[5px_5px_0_0_white,6px_6px_0_0_var(--border)]">
	<span aria-hidden="true" class="absolute top-0 right-6 h-10 w-7 bg-white [clip-path:polygon(0_0,100%_0,100%_100%,50%_70%,0_100%)]"></span>
	<h1 class="font-serif text-3xl capitalize leading-tight font-bold sm:text-4xl">{data.book.title}</h1>
	<p class="mt-1 text-sm font-bold">{data.book.author ? `${data.book.author} · ` : ''}{data.cards.length} cards</p>
	<!-- one compact row: Scan and Flashcards are icon-only below sm, Quiz keeps its label -->
	<div class="mt-4 flex gap-2">
		<Button href="/scan?book={data.book.id}" aria-label="Scan" class="size-11 rounded-full bg-white p-0 font-bold text-slate-900 hover:bg-white/90 sm:w-auto sm:px-4"><ScanText class="size-5" /><span class="hidden sm:inline">Scan</span></Button>
		<Button href="/quiz/flashcards?book={data.book.id}" aria-label="Flashcards" disabled={!data.cards.length} class="size-11 rounded-full bg-white p-0 font-bold text-slate-900 hover:bg-white/90 sm:w-auto sm:px-4"><Layers class="size-5" /><span class="hidden sm:inline">Flashcards</span></Button>
		<Button href="/quiz?go=1&book={data.book.id}" disabled={!data.cards.length} class="h-11 rounded-full bg-lime px-5 font-extrabold text-slate-950 hover:bg-lime/90"><Brain class="size-5" /> Quiz</Button>
	</div>
</header>

<!-- add word -->
<form
	method="POST"
	action="?/add"
	class="mt-6 space-y-3"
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
		<Input name="word" bind:value={word} placeholder="New word you underlined…" class="h-12 rounded-full border-0 bg-card px-5 text-base shadow-sm" autocomplete="off" oninput={() => { meanings = []; definition = partOfSpeech = example = phonetic = ''; notFound = false; }} onkeydown={(e) => e.key === 'Enter' && !definition && (e.preventDefault(), lookupWord())} />
		<MicButton onresult={(t) => { word = cleanWord(t); lookupWord(); }} oninterim={(t) => (word = t)} title="Say the word" class="size-12" />
		<Button class="h-12 rounded-full px-5 font-bold" onclick={lookupWord} disabled={!word || looking} aria-label="Look up meaning">
			{#if looking}<LoaderCircle class="size-4 animate-spin" />{:else}<Wand class="size-4" />{/if}
			<span class="hidden sm:inline">Add</span>
		</Button>
	</div>

	{#if definition || notFound}
		<div class="animate-float-in space-y-3 rounded-2xl border bg-card p-4">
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
	<h2 class="text-lg font-bold">{shown.length} cards shown {#if missingDefs}<Badge variant="amber" class="ml-1">{missingDefs} need a meaning</Badge>{/if}</h2>
	<div class="relative w-44">
		<Search class="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
		<Input bind:value={filter} placeholder="Filter" class="h-11 rounded-full border-0 bg-card pl-8 shadow-sm" />
	</div>
</div>

<div class="grid gap-3">
	{#each shown as c (c.id)}
		{const tries = $derived(c.right + c.wrong)}
		<!-- a page from the book: cream paper bound to a blue spine -->
		<article class="relative overflow-hidden rounded-[6px_16px_16px_6px] border-l-8 border-l-primary bg-[#fffcf3] p-5 pl-6 text-slate-900 shadow-sm dark:bg-card dark:text-card-foreground">
			<span aria-hidden="true" class="pointer-events-none absolute inset-y-0 left-0 w-5 bg-linear-to-r from-black/10 to-transparent"></span>
			<div class="flex items-start justify-between gap-3">
				<div class="flex min-w-0 flex-wrap items-center gap-2">
					<h3 class="min-w-0 font-serif text-2xl font-bold wrap-anywhere sm:text-3xl">{c.word}</h3>
					{#if c.partOfSpeech}<span class="rounded-full bg-[#eef1fb] px-3 dark:bg-white/10 py-0.5 text-sm font-semibold">{c.partOfSpeech}</span>{/if}
				</div>
				<div class="flex shrink-0 gap-2">
					<Button size="icon" class="size-11 rounded-2xl bg-lime text-lime-foreground hover:bg-lime/80" onclick={() => speak(c.word)} aria-label="Pronounce"><Volume2 class="size-5" /></Button>
					<Button variant="ghost" size="icon" class="size-11 rounded-2xl bg-[#eef1fb] text-slate-900 hover:bg-[#e2e7f8] dark:bg-white/10 dark:text-card-foreground dark:hover:bg-white/20" onclick={() => (editing = editing === c.id ? null : c.id)} aria-label="Edit meaning"><Pencil class="size-4" /></Button>
					<Button variant="ghost" size="icon" class="size-11 rounded-2xl bg-[#eef1fb] text-slate-900 hover:bg-[#e2e7f8] dark:bg-white/10 dark:text-card-foreground dark:hover:bg-white/20" aria-label="Delete card" onclick={() => ((pending = { id: c.id, word: c.word }), (confirmOpen = true))}><X class="size-5" /></Button>
				</div>
			</div>
			{#if editing === c.id}
				<form method="POST" action="?/update" class="mt-3 flex gap-2" {@attach fromAction(enhance, () => () => async ({ update }) => { editing = null; await update(); })}>
					<input type="hidden" name="id" value={c.id} />
					<Input name="definition" value={c.definition} class="h-10 bg-white text-slate-900 dark:bg-white/5 dark:text-card-foreground" />
					<Button type="submit" variant="neon">Save</Button>
				</form>
			{:else}
				<p class={cn('mt-3 font-serif text-lg leading-snug', !c.definition && 'text-amber-700 italic dark:text-amber-400')}>{c.definition || 'No meaning yet'}</p>
			{/if}
			{#if c.sentence}<p class="mt-3 border-l-4 border-lime pl-3 font-serif text-slate-500 italic dark:text-slate-400">{c.sentence}</p>
			{:else if c.example}<p class="mt-3 font-serif text-sm text-slate-500 dark:text-slate-400">e.g. {c.example}</p>{/if}
			<div class="mt-4 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
				<div class="flex gap-0.5" title="Level {c.box}/5">
					{#each [1, 2, 3, 4, 5] as lvl (lvl)}
						<span class={cn('h-1.5 w-3 rounded-full', lvl <= c.box ? (c.box >= 4 ? 'bg-lime' : 'bg-primary') : 'bg-slate-200 dark:bg-white/15')}></span>
					{/each}
				</div>
				{#if c.page}<span>p.{c.page}</span>{/if}
				{#if tries}<span class={cn(c.wrong > c.right && 'text-red-600 dark:text-red-400')}>{c.right}✓ {c.wrong}✗</span>{/if}
			</div>
		</article>
	{:else}
		<p class="py-10 text-center text-sm text-muted-foreground">{data.cards.length ? 'Nothing matches that filter.' : 'No words yet. Type, say, or scan the ones you underlined.'}</p>
	{/each}
</div>

<ConfirmDelete bind:open={confirmOpen} action="?/remove" id={pending.id} title="Remove “{pending.word}”?" description="This deletes the card from this book." />

<script lang="ts">
	import Camera from '@lucide/svelte/icons/camera';
	import RotateCw from '@lucide/svelte/icons/rotate-cw';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import ScanText from '@lucide/svelte/icons/scan-text';
	import Wand from '@lucide/svelte/icons/wand-sparkles';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import X from '@lucide/svelte/icons/x';
	import Plus from '@lucide/svelte/icons/plus';
	import Check from '@lucide/svelte/icons/check';
	import { onDestroy } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import { goto } from '$app/navigation';
	import { Button } from '#lib/components/ui/button';
	import { Input } from '#lib/components/ui/input';
	import { Label } from '#lib/components/ui/label';
	import { Progress } from '#lib/components/ui/progress';
	import { Slider } from '#lib/components/ui/slider';
	import * as Select from '#lib/components/ui/select';
	import MicButton from '#lib/components/MicButton.svelte';
	import { autoOrient, detectFromImage, disposeWorker, rotateToCanvas, type OcrResult, type OcrWord } from '#lib/ocr/underline';
	import { cleanWord } from '#lib/text';
	import { cn } from '#lib/utils';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let file = $state<File | null>(null);
	let rotation = $state(0);
	let preview = $state('');
	let canvas: HTMLCanvasElement | null = null;
	let busy = $state(false);
	let status = $state('');
	let pct = $state(0);
	let result = $state<OcrResult | null>(null);
	let sensitivity = $state(0.5);
	const overrides = new SvelteMap<number, boolean>();
	let manual = $state<string[]>([]);
	let manualInput = $state('');
	// svelte-ignore state_referenced_locally
	let bookId = $state(data.preselect ?? data.books[0]?.id ?? '__new');
	let newTitle = $state('');
	let saving = $state(false);
	let errorMsg = $state('');

	const isOn = (w: OcrWord) => overrides.get(w.id) ?? w.score >= sensitivity;
	const picked = $derived.by(() => {
		const seen = new Set<string>();
		const out: { word: string; sentence: string | null }[] = [];
		for (const w of result?.words ?? []) {
			if (!isOn(w)) continue;
			const k = w.clean.toLowerCase();
			if (seen.has(k)) continue;
			seen.add(k);
			out.push({ word: w.clean, sentence: w.sentence || null });
		}
		for (const m of manual) {
			const k = m.toLowerCase();
			if (!seen.has(k)) {
				seen.add(k);
				out.push({ word: m, sentence: null });
			}
		}
		return out;
	});

	async function render() {
		if (!file) return;
		canvas = await rotateToCanvas(file, rotation);
		preview = canvas.toDataURL('image/jpeg', 0.85);
		result = null;
		overrides.clear();
	}

	async function onFile(e: Event) {
		const f = (e.currentTarget as HTMLInputElement).files?.[0];
		if (!f) return;
		file = f;
		rotation = 0;
		errorMsg = '';
		await render();
		await autoRotate();
	}

	async function rotate(d: number) {
		rotation = (rotation + d + 360) % 360;
		await render();
	}

	async function autoRotate() {
		if (!file) return;
		busy = true;
		try {
			rotation = await autoOrient(file, (s, p) => ((status = s), (pct = p)));
			await render();
		} catch (err) {
			errorMsg = 'Could not auto-rotate, use the rotate buttons.';
			console.error(err);
		} finally {
			busy = false;
		}
	}

	async function detect() {
		if (!canvas) return;
		busy = true;
		errorMsg = '';
		try {
			result = await detectFromImage(canvas, (s, p) => ((status = s), (pct = p)));
			overrides.clear();
			if (!result.words.length) errorMsg = 'No text found. Try a sharper, well-lit photo with the page flat.';
		} catch (err) {
			errorMsg = 'OCR failed. Check your connection the first time (the English model downloads once).';
			console.error(err);
		} finally {
			busy = false;
		}
	}

	function toggle(w: OcrWord) {
		overrides.set(w.id, !isOn(w));
	}

	function removePicked(word: string) {
		const k = word.toLowerCase();
		manual = manual.filter((m) => m.toLowerCase() !== k);
		for (const w of result?.words ?? []) if (w.clean.toLowerCase() === k) overrides.set(w.id, false);
	}

	function addManual(t: string) {
		for (const part of t.split(/[,\s]+/)) {
			const w = cleanWord(part);
			if (w.length > 1) manual = [...manual, w];
		}
		manualInput = '';
	}

	async function save() {
		if (!picked.length) return;
		if (bookId === '__new' && !newTitle.trim()) {
			errorMsg = 'Name the new book first.';
			return;
		}
		saving = true;
		errorMsg = '';
		const res = await fetch('/api/cards', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ bookId: bookId === '__new' ? null : bookId, newBookTitle: newTitle.trim(), items: picked })
		});
		saving = false;
		if (!res.ok) {
			errorMsg = 'Saving failed, try again.';
			return;
		}
		const out = (await res.json()) as { bookId: string };
		await goto(`/books/${out.bookId}`);
	}

	onDestroy(() => void disposeWorker());
</script>

<svelte:head><title>Scan · Underline</title></svelte:head>

<section class="overflow-hidden rounded-3xl bg-primary p-6 text-primary-foreground sm:p-8" style="background-image: radial-gradient(ellipse at top right, color-mix(in oklab, var(--lime) 55%, transparent), transparent 42%);">
	<h1 class="text-3xl font-bold sm:text-4xl">Scan a <span class="text-secondary dark:text-primary-foreground">page</span></h1>
	<p class="mt-2 max-w-lg text-sm">Snap the page you underlined. We read it on your phone and highlight the underlined words. Tap any word to add or remove it.</p>
	{#if !preview}
		<div class="mt-5 flex min-h-32 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-secondary p-5 text-center">
			<Camera class="size-7" />
			<span class="text-xs font-semibold">Page flat, good light, fill the frame</span>
		</div>
		<div class="mt-3 grid gap-2">
			<label class="flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-secondary px-4 text-sm font-semibold text-secondary-foreground transition hover:brightness-105 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2">
				Take a photo
				<input type="file" accept="image/*" capture="environment" class="sr-only" onchange={onFile} />
			</label>
			<label class="flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-card px-4 text-sm font-semibold text-card-foreground transition hover:brightness-95 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2">
				Upload image · JPG, PNG, HEIC
				<input type="file" accept="image/*" class="sr-only" onchange={onFile} />
			</label>
		</div>
	{/if}
</section>

{#if preview}
	<div class="mt-5 flex flex-wrap items-center gap-2">
		<Button variant="outline" size="sm" onclick={() => rotate(-90)} disabled={busy}><RotateCcw class="size-4" /></Button>
		<Button variant="outline" size="sm" onclick={() => rotate(90)} disabled={busy}><RotateCw class="size-4" /></Button>
		<Button variant="outline" size="sm" onclick={autoRotate} disabled={busy}><Wand class="size-4" /> Auto-rotate</Button>
		<Button variant="ghost" size="sm" onclick={() => ((preview = ''), (file = null), (result = null))} disabled={busy}><X class="size-4" /> New photo</Button>
		<div class="flex-1"></div>
		<Button variant="neon" onclick={detect} disabled={busy}>
			{#if busy}<LoaderCircle class="size-4 animate-spin" />{:else}<ScanText class="size-4" />{/if}
			{result ? 'Re-scan' : 'Find underlines'}
		</Button>
	</div>

	{#if busy}
		<div class="mt-3 space-y-1.5">
			<Progress value={pct * 100} />
			<p class="text-xs text-muted-foreground">{status}…</p>
		</div>
	{/if}

	{#if result}
		<div class="glass mt-4 flex items-center gap-3 rounded-2xl border px-4 py-3">
			<Label class="shrink-0">Sensitivity</Label>
			<!-- rtl: lower score threshold = more words picked, so sliding right means "more sensitive" -->
			<Slider type="single" bind:value={sensitivity} min={0.3} max={0.8} step={0.02} dir="rtl" class="flex-1" aria-label="Sensitivity" />
			<span class="w-16 text-right text-xs text-muted-foreground">{picked.length} picked</span>
		</div>
	{/if}

	<div class="relative mt-4 overflow-hidden rounded-2xl border bg-black/40">
		<img src={preview} alt="Your page" class="block h-auto w-full select-none" draggable="false" />
		{#if result}
			{#each result.words as w (w.id)}
				{const on = $derived(isOn(w))}
				<button
					type="button"
					aria-label="{on ? 'Remove' : 'Add'} {w.clean}"
					class={cn(
						'absolute rounded-[3px] transition',
						on ? 'border-2 border-lime bg-lime/25' : 'border border-transparent hover:border-brand/70 hover:bg-brand/15'
					)}
					style="left:{(w.bbox.x0 / result.width) * 100}%;top:{(w.bbox.y0 / result.height) * 100}%;width:{((w.bbox.x1 - w.bbox.x0) / result.width) * 100}%;height:{((w.bbox.y1 - w.bbox.y0) / result.height) * 100 * 1.25}%"
					onclick={() => toggle(w)}
				></button>
			{/each}
		{/if}
	</div>
{/if}

{#if errorMsg}<p class="mt-3 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning">{errorMsg}</p>{/if}

<section class="glass mt-6 space-y-4 rounded-3xl border p-5">
	<div class="flex items-center justify-between">
		<h2 class="font-semibold">Words to save</h2>
		<span class="rounded-full bg-primary px-3 py-0.5 text-xs font-semibold text-primary-foreground" aria-label="{picked.length} words selected">{picked.length}</span>
	</div>
	<div class="flex flex-wrap gap-2">
		{#each picked as p (p.word)}
			<span class="animate-float-in inline-flex items-center gap-1 rounded-full border border-lime/40 bg-lime/10 py-1 pr-1 pl-3 text-sm text-lime">
				{p.word}
				<button class="rounded-full p-0.5 hover:bg-lime/20" onclick={() => removePicked(p.word)} aria-label="Remove {p.word}"><X class="size-3.5" /></button>
			</span>
		{:else}
			<p class="text-sm text-muted-foreground">Nothing yet. Scan a page or add words below.</p>
		{/each}
	</div>
	<div class="flex gap-2">
		<Input bind:value={manualInput} placeholder="Missed one? Type or say it" onkeydown={(e) => e.key === 'Enter' && (e.preventDefault(), addManual(manualInput))} />
		<MicButton onresult={addManual} title="Say words to add" />
		<Button size="icon" onclick={() => addManual(manualInput)} aria-label="Add word"><Plus class="size-4" /></Button>
	</div>
	<div class="grid gap-2">
		<Select.Root type="single" bind:value={bookId}>
			<Select.Trigger class="w-full" aria-label="Book">{data.books.find((b) => b.id === bookId)?.title ?? '+ New book…'}</Select.Trigger>
			<Select.Content>
				{#each data.books as b (b.id)}<Select.Item value={b.id} label={b.title} />{/each}
				<Select.Item value="__new" label="+ New book…" />
			</Select.Content>
		</Select.Root>
		{#if bookId === '__new'}
			<Input bind:value={newTitle} placeholder="New book title" />
		{/if}
		<Button variant="neon" class="w-full rounded-full" onclick={save} disabled={!picked.length || saving}>
			{#if saving}<LoaderCircle class="size-4 animate-spin" />{:else}<Check class="size-4" />{/if}
			Save {picked.length || ''} card{picked.length === 1 ? '' : 's'}
		</Button>
	</div>
	<p class="text-xs text-muted-foreground">Meanings are fetched automatically. The sentence from the page is saved as context for each card.</p>
</section>

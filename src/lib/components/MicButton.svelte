<script lang="ts">
	import Mic from '@lucide/svelte/icons/mic';
	import Square from '@lucide/svelte/icons/square';
	import { onDestroy, onMount } from 'svelte';
	import { Listener, speechSupported } from '#lib/speech.svelte';
	import { cn } from '#lib/utils';

	interface Props {
		onresult: (text: string) => void;
		oninterim?: (text: string) => void;
		class?: string;
		title?: string;
		size?: 'md' | 'lg';
	}
	let { onresult, oninterim, class: className = '', title = 'Speak', size = 'md' }: Props = $props();

	let supported = $state(true);
	const listener = new Listener({ onFinal: (t) => onresult(t), onInterim: (t) => oninterim?.(t) });

	onMount(() => (supported = speechSupported()));
	onDestroy(() => listener.stop());
</script>

<span class="relative inline-flex shrink-0">
	<button
		type="button"
		class={cn(
			'inline-flex shrink-0 items-center justify-center rounded-xl border transition',
			size === 'lg' ? 'size-14 rounded-2xl' : 'size-10',
			listener.listening
				? 'mic-pulse border-lime bg-lime text-lime-foreground'
				: 'border-transparent bg-secondary text-secondary-foreground hover:brightness-105',
			!supported && 'cursor-not-allowed opacity-40',
			className
		)}
		disabled={!supported}
		title={supported ? (listener.listening ? 'Stop listening' : title) : 'Voice input is not supported in this browser'}
		aria-label={title}
		aria-pressed={listener.listening}
		onclick={() => listener.toggle()}
	>
		{#if listener.listening}
			<Square class={size === 'lg' ? 'size-5' : 'size-4'} />
		{:else}
			<Mic class={size === 'lg' ? 'size-6' : 'size-4'} />
		{/if}
	</button>
	{#if listener.error}
		<span role="alert" class="absolute top-full right-0 z-20 mt-1 w-max max-w-56 rounded-lg border border-destructive/40 bg-background px-2 py-1 text-[11px] text-destructive">
			{listener.error}
		</span>
	{/if}
</span>

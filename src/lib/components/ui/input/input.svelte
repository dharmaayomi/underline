<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { cn, type WithElementRef } from '#lib/utils';

	let { ref = $bindable(null), value = $bindable(), type = 'text', class: className, ...restProps }: WithElementRef<HTMLInputAttributes> = $props();
</script>

<input
	bind:this={ref}
	bind:value
	{type}
	class={cn(
		'flex h-10 w-full min-w-0 rounded-xl border border-input bg-background/60 px-3 py-2 text-sm transition placeholder:text-muted-foreground focus-visible:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 disabled:opacity-50',
		className
	)}
	{...restProps}
/>

<script lang="ts">
	import type { HTMLTextareaAttributes } from 'svelte/elements';
	import { cn, type WithElementRef } from '#lib/utils';

	let { ref = $bindable(null), value = $bindable(), class: className, ...restProps }: WithElementRef<HTMLTextareaAttributes, HTMLTextAreaElement> = $props();
</script>

<textarea
	bind:this={ref}
	bind:value
	class={cn(
		'flex min-h-20 w-full rounded-xl border border-input bg-background/60 px-3 py-2 text-sm transition placeholder:text-muted-foreground focus-visible:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30',
		className
	)}
	{...restProps}
></textarea>

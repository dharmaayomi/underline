<script lang="ts">
	import type { HTMLLabelAttributes } from 'svelte/elements';
	import { cn, type WithElementRef } from '#lib/utils';

	let { ref = $bindable(null), class: className, children, ...restProps }: WithElementRef<HTMLLabelAttributes, HTMLLabelElement> = $props();
</script>

<label bind:this={ref} class={cn('text-xs font-medium uppercase tracking-wider text-muted-foreground', className)} {...restProps}>
	{@render children?.()}
</label>

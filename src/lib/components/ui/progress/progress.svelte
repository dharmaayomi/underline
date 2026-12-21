<script lang="ts">
	import { cn } from '#lib/utils';
	let { value = 0, max = 100, class: className = '' }: { value?: number; max?: number; class?: string } = $props();
	const pct = $derived(Math.max(0, Math.min(100, (value / (max || 1)) * 100)));
</script>

<div class={cn('relative h-2 w-full overflow-hidden rounded-full bg-secondary', className)} role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
	<div class="h-full rounded-full bg-linear-to-r from-brand to-lime transition-all duration-500" style="width: {pct}%"></div>
</div>

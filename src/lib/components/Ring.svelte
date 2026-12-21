<script lang="ts">
	let { value = 0, size = 120, stroke = 10, label = '' }: { value?: number; size?: number; stroke?: number; label?: string } = $props();
	const r = $derived((size - stroke) / 2);
	const c = $derived(2 * Math.PI * r);
	const uid = `ring-${Math.random().toString(36).slice(2, 8)}`;
</script>

<div class="relative inline-grid place-items-center" style="width:{size}px;height:{size}px">
	<svg width={size} height={size} class="-rotate-90">
		<defs>
			<linearGradient id={uid} x1="0" y1="0" x2="1" y2="1">
				<stop offset="0%" stop-color="var(--brand)" />
				<stop offset="100%" stop-color="var(--lime)" />
			</linearGradient>
		</defs>
		<circle cx={size / 2} cy={size / 2} {r} fill="none" stroke="currentColor" class="text-secondary" stroke-width={stroke} />
		<circle
			cx={size / 2}
			cy={size / 2}
			{r}
			fill="none"
			stroke="url(#{uid})"
			stroke-width={stroke}
			stroke-linecap="round"
			stroke-dasharray={c}
			stroke-dashoffset={c * (1 - Math.min(100, Math.max(0, value)) / 100)}
			style="transition: stroke-dashoffset .8s ease"
		/>
	</svg>
	<div class="absolute inset-0 grid place-items-center text-center">
		<div>
			<div class="font-display text-2xl font-bold">{Math.round(value)}%</div>
			{#if label}<div class="text-[10px] tracking-widest text-muted-foreground uppercase">{label}</div>{/if}
		</div>
	</div>
</div>

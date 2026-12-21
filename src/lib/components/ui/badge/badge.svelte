<script lang="ts" module>
	import { tv, type VariantProps } from 'tailwind-variants';
	export const badgeVariants = tv({
		base: 'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide',
		variants: {
			variant: {
				default: 'border-brand/40 bg-brand/10 text-brand',
				green: 'border-transparent bg-lime text-lime-foreground',
				red: 'border-destructive/40 bg-destructive/10 text-destructive',
				amber: 'border-warning/40 bg-warning/10 text-warning',
				outline: 'border-border text-muted-foreground'
			}
		},
		defaultVariants: { variant: 'default' }
	});
	export type BadgeVariant = VariantProps<typeof badgeVariants>['variant'];
</script>

<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn } from '#lib/utils';
	let { class: className, variant = 'default', children, ...restProps }: HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant } = $props();
</script>

<span class={cn(badgeVariants({ variant }), className)} {...restProps}>{@render children?.()}</span>

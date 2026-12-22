<script lang="ts">
	import Sun from '@lucide/svelte/icons/sun';
	import Moon from '@lucide/svelte/icons/moon';
	import { tick } from 'svelte';
	import { toggleMode } from 'mode-watcher';
	import { Button } from '#lib/components/ui/button';

	/** new theme grows as a circle from the toggle button; instant where View Transitions are missing or motion is reduced */
	async function toggle(e: MouseEvent) {
		if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return toggleMode();
		const btn = (e.currentTarget as HTMLElement).getBoundingClientRect();
		const x = btn.left + btn.width / 2;
		const y = btn.top + btn.height / 2;
		const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)); // reach the farthest corner
		const t = document.startViewTransition(async () => {
			toggleMode();
			await tick(); // let mode-watcher put the new class on <html> before the "after" snapshot
		});
		await t.ready;
		document.documentElement.animate(
			{ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
			{ duration: 550, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' }
		);
	}
</script>

<Button variant="ghost" size="icon" onclick={toggle}>
	<Sun class="size-4 scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90" />
	<Moon class="absolute size-4 scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0" />
	<span class="sr-only">Toggle theme</span>
</Button>

<script lang="ts">
	import House from '@lucide/svelte/icons/house';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import ScanText from '@lucide/svelte/icons/scan-text';
	import Brain from '@lucide/svelte/icons/brain';
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import LogOut from '@lucide/svelte/icons/log-out';
	import { onMount } from 'svelte';
	import { navigating, page } from '$app/state';
	import { goto, invalidateAll } from '$app/navigation';
	import { authClient } from '#lib/auth-client';
	import { Button } from '#lib/components/ui/button';
	import ModeToggle from '#lib/components/ModeToggle.svelte';
	import { cn } from '#lib/utils';

	let { data, children } = $props();

	const nav = [
		{ href: '/', label: 'Home', icon: House },
		{ href: '/books', label: 'Books', icon: BookOpen },
		{ href: '/scan', label: 'Scan', icon: ScanText },
		{ href: '/quiz', label: 'Quiz', icon: Brain },
		{ href: '/stats', label: 'Stats', icon: ChartColumn }
	];
	const active = (href: string, pathname: string) => (href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`));

	onMount(() => {
		// lets the server group analytics by your local day
		document.cookie = `tzo=${-new Date().getTimezoneOffset()}; path=/; max-age=31536000; samesite=lax`;
	});

	async function signOut() {
		await authClient.signOut();
		await invalidateAll();
		await goto('/login');
	}
</script>

<div class="min-h-dvh pb-32">
	<header class="glass sticky top-0 z-30 border-b">
		<div class="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
			<a href="/" class="flex items-center gap-2.5">
				<span class="grid size-8 place-items-center rounded-lg border border-brand/40 bg-brand/10 font-display font-bold text-brand">U</span>
				<span class="font-display text-lg font-bold"><span class="neon-text">Underline</span></span>
			</a>
			<div class="flex items-center gap-1 text-sm text-muted-foreground">
				<span class="hidden pr-2 sm:inline">{data.user.name}</span>
				<ModeToggle />
				<Button variant="ghost" size="icon" onclick={signOut} aria-label="Sign out"><LogOut class="size-4" /></Button>
			</div>
		</div>
	</header>

	<main class="mx-auto max-w-3xl px-4 py-6">{@render children()}</main>

	<nav class="glass glow-blue fixed inset-x-0 bottom-4 z-40 mx-auto w-[min(94%,30rem)] rounded-2xl border px-2 py-2" style="margin-bottom: env(safe-area-inset-bottom)">
		<ul class="grid grid-cols-5">
			{#each nav as item (item.href)}
				{const Icon = $derived(item.icon)}
				{const on = $derived(active(item.href, navigating.to?.url.pathname ?? page.url.pathname))}
				<li>
					<a
						href={item.href}
						data-sveltekit-preload-code="eager"
						aria-current={active(item.href, page.url.pathname) ? 'page' : undefined}
						class={cn('flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] transition', on ? 'bg-brand/10 text-brand' : 'text-muted-foreground hover:text-foreground')}
					>
						<Icon class="size-5" />
						{item.label}
					</a>
				</li>
			{/each}
		</ul>
	</nav>
</div>

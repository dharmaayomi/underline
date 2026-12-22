<script lang="ts">
	import House from '@lucide/svelte/icons/house';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import ScanText from '@lucide/svelte/icons/scan-text';
	import Brain from '@lucide/svelte/icons/brain';
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import LogOut from '@lucide/svelte/icons/log-out';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import { onMount } from 'svelte';
	import { navigating, page } from '$app/state';
	import { goto, invalidateAll } from '$app/navigation';
	import { authClient } from '#lib/auth-client';
	import { Button } from '#lib/components/ui/button';
	import ModeToggle from '#lib/components/ModeToggle.svelte';
	import { cn } from '#lib/utils';

	let { data, children } = $props();
	let scrollY = $state(0);
	const isBook = $derived(page.route.id === '/(app)/books/[id]');
	const bookTitle = $derived<string | undefined>(isBook ? page.data.book?.title : undefined);
	// swap brand for the book title once the page's own title has scrolled under the header
	const showTitle = $derived(!!bookTitle && scrollY > 80);

	const nav = [
		{ href: '/', label: 'Home', icon: House },
		{ href: '/books', label: 'Books', icon: BookOpen },
		{ href: '/scan', label: 'Scan', icon: ScanText },
		{ href: '/quiz', label: 'Quiz', icon: Brain },
		{ href: '/stats', label: 'Stats', icon: ChartColumn }
	];
	const active = (href: string, pathname: string) => (href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`));
	// logo on the dashboard, the section name everywhere else
	const pageName = $derived(page.url.pathname === '/' ? null : nav.find((i) => active(i.href, page.url.pathname))?.label);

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

<svelte:window bind:scrollY />

<div class={cn('min-h-dvh', isBook ? 'pb-8' : 'pb-32')}>
	<header class="sticky top-0 z-30 border-b bg-background pt-[env(safe-area-inset-top)]">
		<div class="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
			<div class="flex min-w-0 flex-1 items-center gap-1">
			{#if isBook}
				<Button variant="ghost" size="icon" href="/books" aria-label="Back to books" class="-ml-2"><ChevronLeft class="size-5" /></Button>
			{/if}
			<div class="grid min-w-0 flex-1 *:col-start-1 *:row-start-1 *:transition *:duration-200">
				<a href="/" class={cn('flex min-w-0 items-center gap-2.5', showTitle && 'pointer-events-none -translate-y-2 opacity-0')} aria-hidden={showTitle}>
					{#if pageName}
						<img src="/icons/underline-icon%20(bookmark).svg" alt="" class="size-8 shrink-0" />
						<span class="truncate font-display text-lg font-bold">{pageName}</span>
					{:else}
						<img src="/icons/underline-logo-horizontal.svg" alt="Underline" class="h-8 w-auto" />
					{/if}
				</a>
				{#if bookTitle}
					<span class={cn('self-center truncate font-display text-lg font-bold capitalize', !showTitle && 'translate-y-2 opacity-0')} aria-hidden={!showTitle}>{bookTitle}</span>
				{/if}
			</div>
			</div>
			<div class="flex items-center gap-1 text-sm text-muted-foreground">
				<span class="hidden pr-2 sm:inline">{data.user.name}</span>
				<ModeToggle />
				<Button variant="ghost" size="icon" onclick={signOut} aria-label="Sign out"><LogOut class="size-4" /></Button>
			</div>
		</div>
	</header>

	{#key page.url.pathname}
		<main class="page-enter mx-auto max-w-3xl px-4 py-6">
			{#if navigating.to && navigating.to.url.pathname !== page.url.pathname}
				<div role="status" aria-label="Loading" class="space-y-4">
					<div class="h-28 animate-pulse rounded-2xl bg-muted"></div>
					<div class="h-32 animate-pulse rounded-2xl bg-muted"></div>
					<div class="h-24 animate-pulse rounded-2xl bg-muted"></div>
				</div>
			{:else}
				{@render children()}
			{/if}
		</main>
	{/key}

	<!-- book detail has its own back button, so no bottom nav there -->
	{#if !isBook}
	<nav class="bg-card glow-blue fixed inset-x-0 bottom-4 z-40 mx-auto w-[min(94%,30rem)] rounded-2xl border px-2 py-2" style="margin-bottom: env(safe-area-inset-bottom)">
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
	{/if}
</div>

<style>
	@media (prefers-reduced-motion: no-preference) {
		.page-enter {
			animation: enter 160ms ease-out;
		}
		@keyframes enter {
			from {
				opacity: 0;
				transform: translateY(4px);
			}
		}
	}
</style>

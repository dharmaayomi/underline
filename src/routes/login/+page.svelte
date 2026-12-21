<script lang="ts">
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import { goto, invalidateAll } from '$app/navigation';
	import { authClient } from '#lib/auth-client';
	import { Button } from '#lib/components/ui/button';
	import { Input } from '#lib/components/ui/input';
	import { Label } from '#lib/components/ui/label';
	import * as Tabs from '#lib/components/ui/tabs';
	import ModeToggle from '#lib/components/ModeToggle.svelte';

	let mode = $state('signin'); // 'signin' | 'signup'
	let name = $state('');
	let email = $state('');
	let password = $state('');
	let loading = $state(false);
	let error = $state('');

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		loading = true;
		error = '';
		const res =
			mode === 'signup'
				? await authClient.signUp.email({ name: name.trim() || email.split('@')[0], email, password })
				: await authClient.signIn.email({ email, password });
		loading = false;
		if (res.error) {
			error = res.error.message ?? 'Something went wrong';
			return;
		}
		await invalidateAll();
		await goto('/');
	}
</script>

<svelte:head><title>Sign in · Underline</title></svelte:head>

<div class="fixed top-3 right-3"><ModeToggle /></div>
<div class="grid min-h-dvh place-items-center px-4 py-10">
	<div class="w-full max-w-sm">
		<div class="mb-8 text-center">
			<div class="mx-auto mb-4 grid size-16 place-items-center rounded-2xl border glass glow-blue">
				<span class="font-display text-3xl font-bold neon-text">U</span>
			</div>
			<h1 class="font-display text-3xl font-bold"><span class="neon-text">Underline</span></h1>
			<p class="mt-2 text-sm text-muted-foreground">The words you underline in books, turned into quizzes you’ll actually remember.</p>
		</div>

		<form class="glass glow-blue space-y-4 rounded-3xl border p-6" onsubmit={submit}>
			<Tabs.Root bind:value={mode}>
				<Tabs.List class="grid w-full grid-cols-2">
					<Tabs.Trigger value="signin">Sign in</Tabs.Trigger>
					<Tabs.Trigger value="signup">Create account</Tabs.Trigger>
				</Tabs.List>
			</Tabs.Root>
			{#if mode === 'signup'}
				<div class="space-y-1.5">
					<Label for="name">Name</Label>
					<Input id="name" bind:value={name} placeholder="Omik" autocomplete="name" />
				</div>
			{/if}
			<div class="space-y-1.5">
				<Label for="email">Email</Label>
				<Input id="email" type="email" bind:value={email} required autocomplete="email" placeholder="you@email.com" />
			</div>
			<div class="space-y-1.5">
				<Label for="password">Password</Label>
				<Input id="password" type="password" bind:value={password} required minlength={6} autocomplete={mode === 'signup' ? 'new-password' : 'current-password'} placeholder="••••••••" />
			</div>
			{#if error}<p class="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>{/if}
			<Button type="submit" variant="neon" size="lg" class="w-full" disabled={loading}>
				{#if loading}<LoaderCircle class="size-4 animate-spin" />{/if}
				{mode === 'signup' ? 'Create account' : 'Sign in'}
			</Button>
		</form>
	</div>
</div>

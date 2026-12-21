<script lang="ts">
	import { page } from '$app/state';
	import { Button } from '#lib/components/ui/button';
</script>

<div class="grid min-h-dvh place-items-center px-4 text-center">
	<div>
		<p class="font-display text-6xl font-bold neon-text">{page.status}</p>
		<p class="mt-2 text-muted-foreground">{page.error?.message}</p>
		<Button class="mt-6" variant="neon" href="/">Go home</Button>
	</div>
</div>

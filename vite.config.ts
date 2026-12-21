import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-auto';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

// shortcut: rolldown 1.5.1 segfaults on the client build (multi-threaded race on Windows); drop when a newer rolldown fixes it.
process.env.TOKIO_WORKER_THREADS ??= '1';

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			preprocess: vitePreprocess(),
			adapter: adapter(),
			serviceWorker: { register: true }
		})
	]
});

<script lang="ts">
	import '../app.css';
	import { ModeWatcher } from 'mode-watcher';
	import '@fontsource-variable/plus-jakarta-sans';

	let { children } = $props();
</script>

<ModeWatcher themeColors={{ light: '#eef1ff', dark: '#050d2e' }} />
{@render children()}

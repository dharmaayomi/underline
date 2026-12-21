<script lang="ts">
	import '../app.css';
	import { ModeWatcher } from 'mode-watcher';
	import '@fontsource-variable/plus-jakarta-sans';

	let { children } = $props();
</script>

<ModeWatcher themeColors={{ light: '#ffffff', dark: '#101b2f' }} />
{@render children()}

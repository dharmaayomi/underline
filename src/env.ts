import { defineEnvVars } from '@sveltejs/kit/env';

const optional = (v: string | undefined) => v || undefined;

export const variables = defineEnvVars({
	TURSO_DATABASE_URL: { schema: optional, description: 'libSQL/Turso URL; falls back to file:local.db' },
	TURSO_AUTH_TOKEN: { schema: optional, description: 'Turso auth token (empty for a local file)' },
	BETTER_AUTH_SECRET: { description: 'Long random string used to sign sessions' },
	BETTER_AUTH_URL: { schema: optional, description: 'Public base URL of the app' }
});

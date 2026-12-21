import { requireUser } from '#lib/server/guard';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	const user = requireUser(locals);
	return { user: { name: user.name, email: user.email } };
};

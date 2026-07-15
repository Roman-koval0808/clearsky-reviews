import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { fetchBusinessSuggestions } from '$lib/server/dataforseo';

export const GET: RequestHandler = async ({ url }) => {
    const query = url.searchParams.get('q');

    if (!query) {
        return json({ suggestions: [] });
    }

    try {
        const suggestions = await fetchBusinessSuggestions(query);
        return json({ suggestions });
    } catch (err) {
        console.error('Error fetching business suggestions:', err);
        error(500, 'Failed to fetch business suggestions');
    }
};

import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { fetchAllReviewsAsync } from '$lib/server/dataforseo';

export const POST: RequestHandler = async ({ request }) => {
	const body = await request.json();
	const { url, placeId, businessName } = body;

	if (!url && !placeId && !businessName) {
		error(400, 'A valid URL, Place ID, or Business Name is required');
	}

	const encoder = new TextEncoder();
	const stream = new ReadableStream({
		async start(controller) {
			try {
				const reviews = await fetchAllReviewsAsync(
					{ url, placeId, businessName },
					{
						onProgress(percent) {
							controller.enqueue(encoder.encode(JSON.stringify({ progress: percent }) + '\n'));
						}
					}
				);
				controller.enqueue(
					encoder.encode(JSON.stringify({ progress: 100, reviews, totalCount: reviews.length }) + '\n')
				);
			} catch (err) {
				console.error('Error fetching reviews:', err);
				controller.enqueue(
					encoder.encode(JSON.stringify({ error: 'Failed to fetch reviews' }) + '\n')
				);
			} finally {
				controller.close();
			}
		}
	});

	return new Response(stream, {
		headers: { 'Content-Type': 'application/x-ndjson' }
	});
};

import { DATAFORSEO_USERNAME, DATAFORSEO_PASSWORD } from '$env/static/private';
import type { NormalizedReview, BusinessSuggestion } from '$lib/types';

const BASE_URL = 'https://api.dataforseo.com/v3';

function getAuthHeader(): string {
	return `Basic ${Buffer.from(`${DATAFORSEO_USERNAME}:${DATAFORSEO_PASSWORD}`).toString('base64')}`;
}

async function apiRequest<T>(endpoint: string, body?: unknown): Promise<T> {
	const url = `${BASE_URL}${endpoint}`;
	console.log(`\n[DataForSEO] → ${body ? 'POST' : 'GET'} ${url}`);
	if (body) console.log(`[DataForSEO] → Body:`, JSON.stringify(body, null, 2));

	const response = await fetch(url, {
		method: body ? 'POST' : 'GET',
		headers: {
			Authorization: getAuthHeader(),
			'Content-Type': 'application/json'
		},
		body: body ? JSON.stringify(body) : undefined
	});

	const text = await response.text();
	console.log(`[DataForSEO] ← ${response.status} ${response.statusText}`);
	console.log(`[DataForSEO] ← Response:`, text.slice(0, 2000));

	if (!response.ok) {
		throw new Error(`DataForSEO API error: ${response.status} ${response.statusText} — ${text.slice(0, 500)}`);
	}

	return JSON.parse(text) as T;
}

function extractKeyword(input: string): string {
	try {
		const parsed = new URL(input.startsWith('http') ? input : `https://${input}`);
		return parsed.hostname.replace(/^www\./, '');
	} catch {
		return input;
	}
}

function normalizeGoogleReview(item: Record<string, unknown>, index: number): NormalizedReview {
	const rating = item.rating as { value?: number } | number | undefined;
	const ratingValue = typeof rating === 'object' ? (rating?.value ?? 0) : (rating ?? 0);

	return {
		id: `google-${(item.review_id as string) ?? index}`,
		source: 'google',
		author: (item.profile_name as string) ?? (item.author_title as string) ?? 'Anonymous',
		authorImage: (item.profile_image_url as string) ?? (item.author_image_url as string) ?? undefined,
		rating: ratingValue as number,
		text: (item.review_text as string) ?? (item.snippet as string) ?? '',
		date: (item.time_ago as string) ?? (item.original_review_date as string) ?? '',
		url: (item.review_url as string) ?? (item.url as string) ?? undefined
	};
}

function normalizeTripAdvisorReview(
	item: Record<string, unknown>,
	index: number
): NormalizedReview {
	const rating = item.rating as { value?: number } | number | undefined;
	const ratingValue = typeof rating === 'object' ? (rating?.value ?? 0) : (rating ?? 0);

	const userProfile = item.user_profile as Record<string, unknown> | undefined;
	const author =
		(userProfile?.name as string) ??
		(item.author as string) ??
		(item.profile_name as string) ??
		'TripAdvisor Reviewer';
	const authorImage = (userProfile?.image_url as string) ?? (item.profile_image_url as string) ?? undefined;

	// API returns timestamp (UTC); prefer it, then date_of_visit, then date/published_date
	const date =
		(item.timestamp as string) ??
		(item.date_of_visit as string) ??
		(item.date as string) ??
		(item.published_date as string) ??
		'';

	return {
		id: `tripadvisor-${(item.review_id as string) ?? index}`,
		source: 'tripadvisor',
		author,
		authorImage: authorImage || undefined,
		rating: ratingValue as number,
		text: (item.review_text as string) ?? (item.title as string) ?? '',
		date,
		url: (item.review_url as string) ?? (item.url as string) ?? undefined
	};
}
// --- Task-based endpoints (async: post then poll) ---

async function postTask(endpoint: string, params: Record<string, unknown>): Promise<string | null> {
	try {
		const data = await apiRequest<Record<string, unknown>>(endpoint, [params]);
		const tasks = (data.tasks as Record<string, unknown>[]) ?? [];
		const taskId = (tasks[0]?.id as string) ?? null;
		const taskStatus = tasks[0]?.status_code;
		console.log(`[Reviews] task_post ${endpoint} → id=${taskId}, status=${taskStatus}`);
		return taskId;
	} catch (error) {
		console.error(`[Reviews] task_post ${endpoint} failed:`, error);
		return null;
	}
}

async function getTaskResult(
	endpoint: string,
	taskId: string
): Promise<{ done: boolean; result: Record<string, unknown>[] | null }> {
	try {
		const data = await apiRequest<Record<string, unknown>>(`${endpoint}/${taskId}`);
		const tasks = (data.tasks as Record<string, unknown>[]) ?? [];
		const task = tasks[0];

		if (!task || task.status_code !== 20000) {
			return { done: false, result: null };
		}

		return { done: true, result: (task.result as Record<string, unknown>[]) ?? [] };
	} catch {
		return { done: false, result: null };
	}
}

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

async function pollTask(
	endpoint: string,
	taskId: string,
	maxAttempts: number,
	delayMs: number,
	options?: { onProgress?: (percent: number) => void }
): Promise<Record<string, unknown>[] | null> {
	for (let i = 0; i < maxAttempts; i++) {
		options?.onProgress?.(Math.round(((i + 1) / (maxAttempts + 1)) * 100));
		await sleep(delayMs);
		const { done, result } = await getTaskResult(endpoint, taskId);
		console.log(`[Reviews] poll ${endpoint}/${taskId} attempt ${i + 1}/${maxAttempts} → done=${done}`);
		if (done) {
			options?.onProgress?.(100);
			return result;
		}
	}
	return null;
}

/**
 * Fetch Google reviews via task_post + task_get.
 */
async function fetchGoogleReviews(
	params: { keyword?: string; place_id?: string },
	options?: { onProgress?: (percent: number) => void }
): Promise<NormalizedReview[]> {
	options?.onProgress?.(5);
	const taskId = await postTask('/business_data/google/reviews/task_post', {
		...params,
		location_name: 'United States',
		language_name: 'English',
		depth: 50
	});
	if (!taskId) return [];

	const result = await pollTask('/business_data/google/reviews/task_get', taskId, 24, 5000, {
		onProgress: (p) => options?.onProgress?.(5 + p * 0.95)
	});
	if (!result) return [];

	const reviews: NormalizedReview[] = [];
	for (const r of result) {
		const items = (r.items as Record<string, unknown>[]) ?? [];
		reviews.push(...items.map((item, i) => normalizeGoogleReview(item, i)));
	}
	console.log(`[Reviews] Google → ${reviews.length} reviews`);
	return reviews;
}

/**
 * Fetch TripAdvisor reviews: search for url_path first, then fetch reviews.
 */
const TA_STOP_WORDS = new Set(
	'the a an and or but in on at to for of by with as is was are were been be have has had do does did will would could should may might must can'.split(
		' '
	)
);

function getTaSearchWords(keyword: string): string[] {
	const words = keyword
		.toLowerCase()
		.split(/\s+/)
		.filter((w) => w.length >= 2 && !TA_STOP_WORDS.has(w));
	return words.length > 0 ? words : keyword.toLowerCase().split(/\s+/).filter((w) => w.length >= 2);
}

async function fetchTripAdvisorReviews(
	keyword: string,
	options?: { onProgress?: (percent: number) => void }
): Promise<NormalizedReview[]> {
	options?.onProgress?.(5);
	// Step 1: Search for the TripAdvisor url_path
	const searchTaskId = await postTask('/business_data/tripadvisor/search/task_post', {
		keyword,
		location_name: 'United States',
		language_name: 'English'
	});

	if (!searchTaskId) return [];

	const searchResult = await pollTask(
		'/business_data/tripadvisor/search/task_get',
		searchTaskId,
		12,
		5000,
		{ onProgress: (p) => options?.onProgress?.(5 + p * 0.3) }
	);

	if (!searchResult) {
		console.log(`[Reviews] TripAdvisor search timed out for "${keyword}"`);
		return [];
	}

	// Score each search hit; pick the one that best matches meaningful query words (no stop words)
	const queryWords = getTaSearchWords(keyword);
	let bestHit: { url_path: string; title: string } | null = null;
	let bestScore = -1;

	for (const r of searchResult) {
		const items = (r.items as Record<string, unknown>[] | undefined) ?? [];
		const hits = items.length > 0 ? items : (r.url_path ? [r] : []);
		for (const item of hits) {
			const urlPath = (item.url_path as string) ?? (r.url_path as string);
			const title = ((item.title as string) ?? (r.title as string) ?? '').trim();
			if (!urlPath) continue;

			const titleLower = title.toLowerCase();
			const matchCount = queryWords.filter((w) => titleLower.includes(w)).length;
			const matchRatio = queryWords.length > 0 ? matchCount / queryWords.length : 0;
			const firstWordMatches = queryWords.length > 0 && titleLower.includes(queryWords[0]);
			// Must match at least one meaningful word (avoids matching "Lauderdale-By-The-Sea" for "The Hazelton Hotel")
			if (matchCount === 0) continue;
			const score = firstWordMatches ? matchRatio + 1 : matchRatio;
			if (score > bestScore) {
				bestScore = score;
				bestHit = { url_path: urlPath, title };
			}
		}
	}

	if (!bestHit) {
		console.log(`[Reviews] TripAdvisor → no matching listing for "${keyword}"`);
		return [];
	}

	const { url_path: urlPath, title: resultTitle } = bestHit;
	console.log(`[Reviews] TripAdvisor → matched "${resultTitle}" url_path: ${urlPath}`);

	// Step 2: Fetch reviews using the url_path
	const reviewsTaskId = await postTask('/business_data/tripadvisor/reviews/task_post', {
		url_path: urlPath,
		depth: 50
	});

	if (!reviewsTaskId) return [];

	const reviewsResult = await pollTask(
		'/business_data/tripadvisor/reviews/task_get',
		reviewsTaskId,
		12,
		5000,
		{ onProgress: (p) => options?.onProgress?.(35 + p * 0.65) }
	);

	if (!reviewsResult) return [];

	const reviews: NormalizedReview[] = [];
	for (const r of reviewsResult) {
		const rItems = (r.items as Record<string, unknown>[]) ?? [];
		reviews.push(...rItems.map((item, i) => normalizeTripAdvisorReview(item, i)));
	}
	console.log(`[Reviews] TripAdvisor → ${reviews.length} reviews`);
	return reviews;
}

/**
 * Fetch reviews from Google and TripAdvisor in parallel.
 * Calls onProgress(0), then onProgress(50) when first source completes, onProgress(100) when both done.
 */
export async function fetchAllReviewsAsync(
	params: { url?: string; placeId?: string; businessName?: string },
	options?: { onProgress?: (percent: number) => void }
): Promise<NormalizedReview[]> {
	const googleParams = params.placeId
		? { place_id: params.placeId }
		: { keyword: params.url ? extractKeyword(params.url) : params.businessName };
	const taKeyword = params.url ? extractKeyword(params.url) : params.businessName || '';

	let googleProgress = 0;
	let taProgress = 0;

	const update = () => {
		const total = taKeyword ? (googleProgress + taProgress) / 2 : googleProgress;
		options?.onProgress?.(Math.round(total));
	};

	options?.onProgress?.(0);
	console.log(`[Reviews] Starting fetch — google:`, JSON.stringify(googleParams), `ta: "${taKeyword}"`);

	const googlePromise = fetchGoogleReviews(googleParams, {
		onProgress: (p) => {
			googleProgress = p;
			update();
		}
	});

	const taPromise = taKeyword
		? fetchTripAdvisorReviews(taKeyword, {
			onProgress: (p) => {
				taProgress = p;
				update();
			}
		})
		: Promise.resolve([]);

	const [googleResult, taResult] = await Promise.allSettled([googlePromise, taPromise]);
	const google = googleResult.status === 'fulfilled' ? googleResult.value : [];
	const ta = taResult.status === 'fulfilled' ? taResult.value : [];

	// Interleave reviews from both sources
	const reviews: NormalizedReview[] = [];
	const maxLen = Math.max(google.length, ta.length);
	for (let i = 0; i < maxLen; i++) {
		if (i < google.length) reviews.push(google[i]);
		if (i < ta.length) reviews.push(ta[i]);
	}

	console.log(`[Reviews] Done — google: ${google.length}, ta: ${ta.length}, total: ${reviews.length}`);
	return reviews;
}


/**
 * Search for businesses given a keyword.
 */
export async function fetchBusinessSuggestions(keyword: string): Promise<BusinessSuggestion[]> {
	if (!keyword.trim()) return [];

	try {
		const data = await apiRequest<Record<string, unknown>>('/serp/google/maps/live/advanced', [
			{
				keyword,
				location_name: 'United States',
				language_name: 'English',
				limit: 5
			}
		]);

		const tasks = (data.tasks as Record<string, unknown>[]) ?? [];
		const result = tasks[0]?.result as Record<string, unknown>[] ?? [];
		const items = result[0]?.items as Record<string, unknown>[] ?? [];

		return items.map((item) => ({
			placeId: (item.place_id as string) ?? '',
			title: (item.title as string) ?? '',
			address: (item.address as string) ?? '',
			category: (item.category as string) ?? '',
			rating: (item.rating as { value: number })?.value ?? 0,
			reviewsCount: (item.rating as { votes_count: number })?.votes_count ?? 0
		})).filter(item => item.placeId);
	} catch (error) {
		console.error('Failed to fetch business suggestions:', error);
		return [];
	}
}

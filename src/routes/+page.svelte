<script lang="ts">
	import { fade } from 'svelte/transition';
	import type { NormalizedReview, SortOption, SourceFilter } from '$lib/types';
	import type { BusinessSuggestion } from '$lib/types';
	import HeroSection from '$lib/components/HeroSection.svelte';
	import SearchBar from '$lib/components/SearchBar.svelte';
	import SortBar from '$lib/components/SortBar.svelte';
	import ReviewCard from '$lib/components/ReviewCard.svelte';
	import ReviewModal from '$lib/components/ReviewModal.svelte';

	const PAGE_SIZE = 20;

	let reviews = $state<NormalizedReview[]>([]);
	let suggestions = $state<BusinessSuggestion[]>([]);
	let loading = $state(false);
	let errorMsg = $state('');
	let activeSort = $state<SortOption>('relevant');
	let sourceFilter = $state<SourceFilter>('all');
	let hasSearched = $state(false);
	let visibleCount = $state(PAGE_SIZE);
	let selectedReview = $state<NormalizedReview | null>(null);
	let progress = $state(0);

	const sortedReviews = $derived.by(() => {
		const sorted = [...reviews];
		switch (activeSort) {
			case 'newest':
				return sorted.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
			case 'highest':
				return sorted.sort((a, b) => b.rating - a.rating);
			case 'lowest':
				return sorted.sort((a, b) => a.rating - b.rating);
			default:
				return sorted;
		}
	});

	const filteredReviews = $derived.by(() =>
		sourceFilter === 'all' ? sortedReviews : sortedReviews.filter((r) => r.source === sourceFilter)
	);
	const visibleReviews = $derived(filteredReviews.slice(0, visibleCount));
	const hasMore = $derived(visibleCount < filteredReviews.length);

	const loadMoreRef = $state<{ fn: () => void }>({ fn: () => {} });
	$effect(() => {
		loadMoreRef.fn = () => {
			visibleCount = Math.min(visibleCount + PAGE_SIZE, filteredReviews.length);
		};
	});

	function loadMoreOnScroll(node: HTMLElement, ref: { fn: () => void }) {
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries[0]?.isIntersecting) ref.fn();
			},
			{ rootMargin: '200px', threshold: 0 }
		);
		observer.observe(node);
		return {
			destroy() {
				observer.disconnect();
			}
		};
	}

	/** Submit: URL or placeId+businessName → fetch reviews. Business name only → fetch businesses (suggestions). */
	async function handleSearch(params: { url?: string; placeId?: string; businessName?: string }) {
		loading = true;
		errorMsg = '';
		hasSearched = true;
		reviews = [];

		try {
			// Business name only → fetch suggestions; user will pick one to load reviews
			if (params.businessName && !params.placeId && !params.url) {
				const res = await fetch(`/api/search?q=${encodeURIComponent(params.businessName)}`);
				if (!res.ok) throw new Error('Search failed');
				const data = await res.json();
				suggestions = data.suggestions ?? [];
				return;
			}

			// URL or placeId+businessName → fetch reviews (streaming progress)
			suggestions = [];
			progress = 0;
			await readReviewsStream('/api/reviews', params);
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : 'Something went wrong';
			reviews = [];
			suggestions = [];
		} finally {
			loading = false;
		}
	}

	/** User clicked a business from the list → fetch reviews for that business. */
	async function handlePickBusiness(s: BusinessSuggestion) {
		suggestions = [];
		loading = true;
		errorMsg = '';
		progress = 0;
		try {
			await readReviewsStream('/api/reviews', { placeId: s.placeId, businessName: s.title });
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : 'Something went wrong';
			reviews = [];
		} finally {
			loading = false;
		}
	}

	/** Read NDJSON stream from POST /api/reviews and update progress + reviews. */
	async function readReviewsStream(
		url: string,
		params: { url?: string; placeId?: string; businessName?: string }
	) {
		const res = await fetch(url, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(params)
		});
		if (!res.ok) {
			const data = await res.json().catch(() => null);
			throw new Error(data?.message ?? `Request failed (${res.status})`);
		}
		const reader = res.body?.getReader();
		if (!reader) throw new Error('No response body');
		const decoder = new TextDecoder();
		let buffer = '';
		while (true) {
			const { done, value } = await reader.read();
			buffer += decoder.decode(value, { stream: !done });
			const lines = buffer.split('\n');
			buffer = lines.pop() ?? '';
			for (const line of lines) {
				if (!line.trim()) continue;
				try {
					const obj = JSON.parse(line);
					if (obj.error) throw new Error(obj.error);
					if (obj.progress !== undefined) progress = obj.progress;
					if (obj.reviews !== undefined) {
						reviews = obj.reviews;
						visibleCount = PAGE_SIZE;
					}
				} catch (e) {
					if (e instanceof SyntaxError) continue;
					throw e;
				}
			}
			if (done) break;
		}
	}

	function setSourceFilter(s: SourceFilter) {
		sourceFilter = s;
		visibleCount = PAGE_SIZE;
	}
</script>

<svelte:head>
	<title>Clearsky Reviews</title>
	<meta
		name="description"
		content="Aggregate and monitor business reviews from Google, TripAdvisor and more."
	/>
</svelte:head>

<main class="mx-auto max-w-5xl px-6 py-12">
	<h1 class="mb-10 text-center text-5xl font-light tracking-tight">Reviews</h1>

	<HeroSection />

	<div class="mt-10">
		<SearchBar onsubmit={handleSearch} disabled={loading} />
	</div>

	{#if loading}
		<div out:fade class="mt-12 flex flex-col items-center gap-4">
			<div
				class="size-10 animate-spin rounded-full border-2 border-gray-200 border-t-gray-900"
				aria-hidden="true"
			></div>
			<p class="text-sm text-gray-500">Collecting reviews…</p>
			<p class="text-xs tabular-nums text-gray-400">{progress}%</p>
		</div>
	{:else if errorMsg}
		<div class="mt-10 rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
			{errorMsg}
		</div>
	{:else if hasSearched && suggestions.length > 0}
		<hr class="my-10 border-gray-200" />
		<p class="mb-4 text-sm font-medium tracking-wider text-gray-800 uppercase">Select a business</p>
		<div class="divide-y divide-gray-100 rounded-lg border border-gray-100">
			{#each suggestions as s}
				<button
					type="button"
					onclick={() => handlePickBusiness(s)}
					class="flex w-full flex-col items-start gap-1 px-4 py-4 text-left transition-colors hover:bg-gray-50"
				>
					<span class="font-medium text-gray-900">{s.title}</span>
					<span class="text-xs text-gray-500">{s.category} • {s.address}</span>
					{#if s.rating}
						<div class="mt-0.5 flex items-center gap-2">
							<span class="text-xs font-semibold text-gray-700">{s.rating}</span>
							<div class="flex gap-0.5">
								{#each Array(5) as _, i}
									<div
										class="h-1.5 w-1.5 rounded-full {i < Math.round(s.rating)
											? 'bg-amber-400'
											: 'bg-gray-200'}"
									></div>
								{/each}
							</div>
							<span class="text-xs text-gray-400">({s.reviewsCount} reviews)</span>
						</div>
					{/if}
				</button>
			{/each}
		</div>
	{:else if hasSearched && reviews.length > 0}
		<hr class="my-10 border-gray-200" />
		<p class="mb-6 text-sm font-medium tracking-wider text-gray-800 uppercase">
			Reviews ({filteredReviews.length})
		</p>
		<div class="mb-4 flex flex-wrap items-end gap-8">
			<SortBar active={activeSort} onsort={(s) => ((activeSort = s), (visibleCount = PAGE_SIZE))} />
			<div>
				<p class="mb-1 text-sm text-gray-500">Source</p>
				<div class="flex gap-4">
					<button
						class="text-sm font-medium transition-colors {sourceFilter === 'all'
							? 'text-gray-900'
							: 'text-gray-400 hover:text-gray-600'}"
						onclick={() => setSourceFilter('all')}
					>
						All
					</button>
					<button
						class="text-sm font-medium transition-colors {sourceFilter === 'google'
							? 'text-gray-900'
							: 'text-gray-400 hover:text-gray-600'}"
						onclick={() => setSourceFilter('google')}
					>
						Google
					</button>
					<button
						class="text-sm font-medium transition-colors {sourceFilter === 'tripadvisor'
							? 'text-gray-900'
							: 'text-gray-400 hover:text-gray-600'}"
						onclick={() => setSourceFilter('tripadvisor')}
					>
						TripAdvisor
					</button>
				</div>
			</div>
		</div>
		<div class="mt-6 h-[70vh] min-h-[400px] overflow-y-auto overflow-x-hidden rounded-lg border border-gray-100 divide-y divide-gray-100">
			{#each visibleReviews as review (review.id)}
				<ReviewCard {review} onclick={() => (selectedReview = review)} />
			{/each}
			{#if hasMore}
				<div use:loadMoreOnScroll={loadMoreRef} class="h-1 w-full" aria-hidden="true"></div>
			{/if}
		</div>
	{:else if hasSearched}
		<hr class="my-10 border-gray-200" />
		<p class="mt-8 text-center text-sm text-gray-400">
			No businesses found. Try a different search.
		</p>
	{/if}
</main>

{#if selectedReview}
	<ReviewModal review={selectedReview} onclose={() => (selectedReview = null)} />
{/if}

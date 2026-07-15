<script lang="ts">
	import type { NormalizedReview } from '$lib/types';
	import StarRating from './StarRating.svelte';

	let {
		review,
		onclose
	}: {
		review: NormalizedReview;
		onclose: () => void;
	} = $props();

	const sourceLabels: Record<string, string> = {
		google: 'Google',
		tripadvisor: 'TripAdvisor'
	};

	const sourceColors: Record<string, string> = {
		google: 'bg-blue-50 text-blue-700 border-blue-200',
		tripadvisor: 'bg-emerald-50 text-emerald-700 border-emerald-200'
	};

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') onclose();
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<!-- Backdrop -->
<button
	class="animate-fade-in fixed inset-0 z-[100] bg-black/40 backdrop-blur-sm"
	onclick={onclose}
	aria-label="Close review"
	tabindex="-1"
></button>

<!-- Modal -->
<div class="pointer-events-none fixed inset-0 z-[101] flex items-center justify-center p-4">
	<div
		class="modal-box animate-scale-in pointer-events-auto w-full max-w-lg max-h-[90vh] rounded-2xl bg-white shadow-2xl ring-1 ring-gray-900/5 overflow-y-scroll"
		role="dialog"
		aria-modal="true"
	>
		<!-- Header -->
		<div class="flex items-start justify-between border-b border-gray-100 px-6 pt-6 pb-4">
			<div class="flex min-w-0 items-center gap-3">
				{#if review.authorImage}
					<img
						src={review.authorImage}
						alt={review.author}
						class="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-gray-100"
					/>
				{:else}
					<div
						class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gray-100 text-base font-semibold text-gray-500"
					>
						{review.author.charAt(0).toUpperCase()}
					</div>
				{/if}
				<div class="min-w-0">
					<p class="truncate text-sm font-semibold text-gray-900">{review.author}</p>
					<p class="text-xs text-gray-400">{review.date}</p>
				</div>
			</div>
			<button
				onclick={onclose}
				class="ml-4 shrink-0 rounded-full p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
				aria-label="Close"
			>
				<svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
					<path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
				</svg>
			</button>
		</div>

		<!-- Body -->
		<div class="px-6 py-5">
			<div class="mb-4 flex items-center gap-3">
				<StarRating rating={review.rating} />
				<span
					class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase {sourceColors[
						review.source
					] ?? 'border-gray-200 bg-gray-50 text-gray-600'}"
				>
					{sourceLabels[review.source] ?? review.source}
				</span>
			</div>
			<p class="text-sm leading-relaxed whitespace-pre-line text-gray-700">
				{review.text || 'No review text provided.'}
			</p>
		</div>

		<!-- Footer -->
		{#if review.url}
			<div class="border-t border-gray-100 px-6 py-4">
				<a
					href={review.url}
					target="_blank"
					rel="noopener noreferrer"
					class="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 transition-colors hover:text-gray-900"
				>
					View original review
					<svg
						class="h-3.5 w-3.5"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
						stroke-width="2"
					>
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
						/>
					</svg>
				</a>
			</div>
		{/if}
	</div>
</div>

<style>
	.modal-box {
		height: -webkit-fill-available;
	}
	@keyframes fade-in {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
	@keyframes scale-in {
		from {
			opacity: 0;
			transform: scale(0.95) translateY(8px);
		}
		to {
			opacity: 1;
			transform: scale(1) translateY(0);
		}
	}
	:global(.animate-fade-in) {
		animation: fade-in 0.15s ease-out;
	}
	:global(.animate-scale-in) {
		animation: scale-in 0.2s ease-out;
	}
</style>

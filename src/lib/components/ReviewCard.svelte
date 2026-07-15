<script lang="ts">
	import type { NormalizedReview } from '$lib/types';
	import StarRating from './StarRating.svelte';

	let { review, onclick }: { review: NormalizedReview; onclick?: () => void } = $props();

	const sourceLabels: Record<string, string> = {
		google: 'Google Review',
		tripadvisor: 'Trip Advisor'
	};
</script>

<button
	type="button"
	{onclick}
	class="grid w-full cursor-pointer grid-cols-[auto_1fr_1.5fr_auto_auto] items-center gap-6 rounded-lg px-2 py-4 text-left transition-colors hover:bg-gray-50"
>
	<div class="shrink-0">
		{#if review.authorImage}
			<img
				src={review.authorImage}
				alt={review.author}
				class="h-10 w-10 rounded-full object-cover"
			/>
		{:else}
			<div
				class="flex h-10 w-10 items-center justify-center rounded-full border border-gray-300 text-sm text-gray-500"
			>
				{review.author.charAt(0).toUpperCase()}
			</div>
		{/if}
	</div>

	<p class="truncate text-sm text-gray-700">{review.author}</p>

	<div class="min-w-0">
		<p class="truncate text-sm text-gray-800">{review.text}</p>
		<p class="mt-0.5 text-xs text-gray-400">{review.date}</p>
	</div>

	<StarRating rating={review.rating} />

	<span class="text-xs whitespace-nowrap text-gray-500">{sourceLabels[review.source]}</span>
</button>

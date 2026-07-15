<script lang="ts">
	import type { SortOption } from '$lib/types';

	let {
		active = 'relevant' as SortOption,
		onsort
	}: { active: SortOption; onsort: (sort: SortOption) => void } = $props();

	const options: { value: SortOption; label: string }[] = [
		{ value: 'relevant', label: 'Most Relevant' },
		{ value: 'newest', label: 'Newest' },
		{ value: 'highest', label: 'Highest Rating' },
		{ value: 'lowest', label: 'Lowest Rating' }
	];
</script>

<div>
	<p class="mb-1 text-sm text-gray-500">Sort by</p>
	<div class="flex gap-8">
		{#each options as opt}
			<button
				class="text-sm font-medium transition-colors {active === opt.value
					? 'text-gray-900'
					: 'text-gray-400 hover:text-gray-600'}"
				onclick={() => onsort(opt.value)}
			>
				{opt.label}
			</button>
		{/each}
	</div>
</div>

<script lang="ts">
	let {
		onsubmit,
		disabled = false
	}: {
		onsubmit: (params: { url?: string; placeId?: string; businessName?: string }) => void;
		disabled?: boolean;
	} = $props();

	let query = $state('');

	function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (!query.trim()) return;

		if (query.includes('.') && !query.includes(' ')) {
			onsubmit({ url: query.trim() });
		} else {
			onsubmit({ businessName: query.trim() });
		}
	}
</script>

<div class="relative w-full">
	<form onsubmit={handleSubmit} class="w-full">
		<div class="relative">
			<input
				type="text"
				bind:value={query}
				placeholder="Search for a business or enter a URL..."
				{disabled}
				class="w-full border-b border-gray-300 bg-transparent px-1 py-3 pr-8 text-base transition-colors outline-none focus:border-gray-900"
			/>
		</div>
		<div class="mt-2 flex items-end justify-between">
			<p class="text-xs text-gray-400">Search for a business name or enter its website address.</p>
			<button
				type="submit"
				disabled={!query.trim() || disabled}
				class="bg-gray-900 px-8 py-2 text-xs font-medium tracking-widest text-white uppercase transition-colors hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-40"
			>
				Submit
			</button>
		</div>
	</form>
</div>

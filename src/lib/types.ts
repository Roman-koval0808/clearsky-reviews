export type ReviewSource = 'google' | 'tripadvisor';

export type SortOption = 'relevant' | 'newest' | 'highest' | 'lowest';

export type SourceFilter = 'all' | ReviewSource;

export interface NormalizedReview {
	id: string;
	source: ReviewSource;
	author: string;
	authorImage?: string;
	rating: number;
	text: string;
	date: string;
	url?: string;
}

export interface ReviewsResponse {
	reviews: NormalizedReview[];
	totalCount: number;
}

export interface BusinessSuggestion {
	placeId: string;
	title: string;
	address: string;
	category: string;
	rating: number;
	reviewsCount: number;
}

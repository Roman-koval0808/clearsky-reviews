import { fetchAllReviewsAsync } from './src/lib/server/dataforseo.js';

(async () => {
    try {
        const reviews = await fetchAllReviewsAsync({ placeId: "ChIJKfpWbhysPE0RfY050h6jXzo", businessName: "Tisdale Mechanical Contracting Ltd." });
        console.log(reviews);
    } catch (e) {
        console.error(e);
    }
})();

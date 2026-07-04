# Adapter Notes

This MVP is local-first and runs without paid tools. Paid/live integrations should be added only after the scoring model proves useful.

Planned adapters:

- DataForSEO: SERP snapshots, keyword estimates, ads/CPC signals, backlinks, AI/LLM APIs where available.
- SerpApi: Google SERP and AI Overview snapshots.
- Google Search Console: owned-site search visibility and generative/search feature performance where available.
- GA4: owned-site behavior and conversion events.
- Google Business Profile: local service visibility checks.
- Manual imports: Keyword Planner CSV, competitor URL list, outreach results.

Truth rule: never overwrite a metric without storing source, timestamp, and label: live, estimated, historical, manual, or inferred.

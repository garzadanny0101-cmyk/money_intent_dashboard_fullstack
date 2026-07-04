# API Reference

Base URL: `http://localhost:3000`

## GET /api/health
Returns app status and adapter configuration labels.

## GET /api/dashboard
Returns settings, summary metrics, scored opportunities, worklist, skills, prompts, scan targets, latest market scan, and source status.

## GET /api/opportunities
Returns opportunities ranked by Money Intent Score.

## POST /api/opportunities
Creates and persists a scored opportunity.

Example body:

```json
{
  "idea": "AI missed-call receptionist for plumbers",
  "niche": "Plumbers",
  "keywords": ["plumber quote near me", "emergency plumber"],
  "monthlySearches": 2500,
  "trendVelocity": 70,
  "cpc": 8.5,
  "adDensity": 7,
  "painIntensity": 85
}
```

## POST /api/score
Scores a raw opportunity object without saving it.

## POST /api/analyze
Creates an inferred score from a niche/idea/keyword seed without saving it.

## GET /api/market-scans
Returns stored SEO / GEO / AI Overview scan history.

## POST /api/market-scan/run
Runs the saved market scan targets and stores a timestamped scan.

Optional body:

```json
{
  "scanTargets": [
    {
      "idea": "AI Overview optimization for plumbers",
      "niche": "Plumbers",
      "query": "AI Overview optimization for plumbers",
      "sourceType": "manual"
    }
  ],
  "searchConsoleRows": [
    {
      "page": "/ai-seo",
      "query": "ai seo",
      "clicks": 4,
      "previousClicks": 2,
      "impressions": 100,
      "position": 12.4,
      "sourceType": "manual"
    }
  ]
}
```

Guardrail: scan output labels estimates and does not make ranking guarantees.

## POST /api/route-skill
Routes a messy user goal to the best AI skill.

## PATCH /api/worklist?id=w1
Updates a worklist item.

## GET /api/export/opportunities.csv
Exports scored opportunities as CSV.

## GET /api/export/opportunities.json
Exports scored opportunities as JSON.

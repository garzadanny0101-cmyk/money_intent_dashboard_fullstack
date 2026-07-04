# DG Money Intent Dashboard

Full-stack, zero-dependency HTML + Node MVP for a buyer-intent opportunity dashboard.

## What it does

- Scores niches/offers using a 0-100 Money Intent Score.
- Shows factor breakdown, confidence, truth label, and next best action.
- Runs a local API and mobile-friendly HTML dashboard.
- Includes a Skill Router grounded in the uploaded AI Power-User routing logic.
- Saves opportunities in `data/db.json`.
- Exports CSV/JSON.
- Runs tests with Node's built-in test runner.

## Run it

```bash
cd money_intent_dashboard_fullstack
npm test
npm start
```

Open:

```text
http://localhost:3000
```

## Live data setup

This MVP is intentionally local-first. It does not pretend estimated values are live proof.

Optional environment variables for future adapters:

```bash
export DATAFORSEO_LOGIN="your_login"
export DATAFORSEO_PASSWORD="your_password"
export SERPAPI_KEY="your_key"
```

The current app will show whether those are configured, but adapter calls are placeholders until you decide which paid sources are worth the cost.

## Money Intent Score

Weights:

- Search demand: 15%
- Trend acceleration: 15%
- Buyer intent: 20%
- CPC/ad density: 15%
- Competitor monetization: 10%
- AI/SEO visibility gap: 10%
- Audience pain intensity: 10%
- DG execution fit: 5%

## File map

```text
server.js                 # Node full-stack server/API/static hosting
public/index.html         # Dashboard UI
public/styles.css         # Responsive neon UI + theme pill
public/app.js             # Frontend logic
lib/scoring.js            # Money Intent Score engine
lib/router.js             # Skill router
adapters/README.md        # Data source plan
data/db.json              # Local JSON database
docs/PROMPT_CONTRACT.md   # Operating prompt contract
docs/API_REFERENCE.md     # API docs
tests/scoring.test.js     # Test harness
.github/workflows/ci.yml  # CI skeleton
```

## Truth boundary

The included data is estimated/manual seed data. Replace it with Keyword Planner exports, DataForSEO, SerpApi, Search Console, GA4, Google Business Profile, and outreach results before treating it as decision-grade proof.

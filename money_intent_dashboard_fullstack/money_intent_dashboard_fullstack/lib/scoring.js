'use strict';

const WEIGHTS = Object.freeze({
  searchDemand: 0.15,
  trendAcceleration: 0.15,
  buyerIntent: 0.20,
  cpcAdDensity: 0.15,
  competitorMonetization: 0.10,
  visibilityGap: 0.10,
  painIntensity: 0.10,
  executionFit: 0.05,
});

const BUYER_WORDS = [
  'price', 'pricing', 'cost', 'near me', 'quote', 'hire', 'agency', 'service', 'services',
  'software', 'tool', 'best', 'reviews', 'book', 'appointment', 'emergency', 'same day',
  'contractor', 'for business', 'automate', 'missed call', 'lead', 'retainer'
];

function clamp(value, min = 0, max = 100) {
  const n = Number(value);
  if (Number.isNaN(n) || !Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function round(value, places = 1) {
  const p = 10 ** places;
  return Math.round(Number(value) * p) / p;
}

function inferBuyerModifiers(text = '') {
  const lower = String(text).toLowerCase();
  return BUYER_WORDS.filter((word) => lower.includes(word)).length;
}

function normalizeSearchDemand(monthlySearches = 0) {
  // Log scale: 100 monthly is weak, 1k useful, 10k strong, 100k+ very strong.
  const n = Math.max(0, Number(monthlySearches) || 0);
  return clamp((Math.log10(n + 1) / 5) * 100);
}

function normalizeBuyerIntent(input) {
  if (input.buyerIntentScore !== undefined) return clamp(input.buyerIntentScore);
  const modifiers = Number(input.buyerModifiers ?? inferBuyerModifiers(`${input.idea || ''} ${input.keywords || ''}`));
  return clamp(modifiers * 12.5);
}

function normalizeCpcAdDensity(input) {
  if (input.cpcAdDensityScore !== undefined) return clamp(input.cpcAdDensityScore);
  const cpc = Math.max(0, Number(input.cpc || 0));
  const adDensity = clamp(input.adDensity ?? 0, 0, 10);
  // CPC is capped around $10 for the MVP score; ad density is 0-10.
  return clamp((Math.min(cpc, 10) * 6) + (adDensity * 4));
}

function normalizeConfidence(input, factorCount) {
  const sourceCount = Array.isArray(input.sources) ? input.sources.length : 0;
  const liveBonus = String(input.dataMode || '').toLowerCase() === 'live' ? 18 : 0;
  const manualBonus = String(input.dataMode || '').toLowerCase() === 'manual' ? 10 : 0;
  const estimatedPenalty = String(input.dataMode || '').toLowerCase() === 'mock' ? -10 : 0;
  const completeness = clamp((factorCount / 8) * 54, 0, 54);
  return clamp(28 + completeness + (sourceCount * 4) + liveBonus + manualBonus + estimatedPenalty, 20, 96);
}

function recommendedAction(score, input) {
  const niche = input.niche || input.idea || 'this opportunity';
  if (score >= 85) return `Build a 1-page offer for ${niche}, run 25 outreach messages, and track replies today.`;
  if (score >= 75) return `Validate ${niche} with 10 manual SERP checks and 15 owner/outreach messages before building.`;
  if (score >= 60) return `Keep ${niche} on the watchlist. Patch the weakest signal before spending time.`;
  return `Reject or park ${niche} until buyer intent, CPC/ad density, or pain evidence improves.`;
}

function scoreOpportunity(input = {}) {
  const factors = {
    searchDemand: normalizeSearchDemand(input.monthlySearches ?? input.searchVolume ?? 0),
    trendAcceleration: clamp(input.trendVelocity ?? input.trendAcceleration ?? 0),
    buyerIntent: normalizeBuyerIntent(input),
    cpcAdDensity: normalizeCpcAdDensity(input),
    competitorMonetization: clamp(input.competitorMonetization ?? input.competitorPriceSignal ?? 0),
    visibilityGap: clamp(input.visibilityGap ?? input.aiVisibilityGap ?? 0),
    painIntensity: clamp(input.painIntensity ?? input.audiencePain ?? 0),
    executionFit: clamp(input.executionFit ?? input.dgExecutionFit ?? 0),
  };

  const score = Object.entries(WEIGHTS).reduce((sum, [key, weight]) => sum + factors[key] * weight, 0);
  const providedFactorCount = Object.values(factors).filter((v) => v > 0).length;
  const confidence = normalizeConfidence(input, providedFactorCount);
  const rounded = round(score, 1);

  return {
    score: rounded,
    grade: rounded >= 85 ? 'A' : rounded >= 75 ? 'B' : rounded >= 60 ? 'C' : 'Reject',
    confidence: round(confidence, 1),
    factors: Object.fromEntries(Object.entries(factors).map(([k, v]) => [k, round(v, 1)])),
    weights: WEIGHTS,
    nextAction: recommendedAction(rounded, input),
    truthLabel: input.dataMode || 'estimated',
    computedAt: new Date().toISOString(),
  };
}

function opportunityFromSeed(seed = {}) {
  const keywords = Array.isArray(seed.keywords) ? seed.keywords.join(' ') : String(seed.keywords || seed.idea || seed.niche || '');
  const text = `${seed.idea || ''} ${seed.niche || ''} ${keywords}`.toLowerCase();
  const urgent = ['emergency', 'missed call', 'near me', 'same day', 'quote', 'appointment'].some((w) => text.includes(w));
  const b2b = ['business', 'contractor', 'roof', 'hvac', 'plumber', 'law', 'dentist', 'med spa', 'auto'].some((w) => text.includes(w));
  const aiFit = ['ai', 'automation', 'receptionist', 'intake', 'follow-up', 'lead'].some((w) => text.includes(w));
  const modifiers = inferBuyerModifiers(text);

  return {
    id: seed.id || `opp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    idea: seed.idea || `AI speed-to-lead for ${seed.niche || 'local service businesses'}`,
    niche: seed.niche || 'local services',
    keywords: Array.isArray(seed.keywords) ? seed.keywords : String(seed.keywords || '').split(',').map((x) => x.trim()).filter(Boolean),
    monthlySearches: Number(seed.monthlySearches || (b2b ? 2400 : 900)),
    trendVelocity: Number(seed.trendVelocity || (aiFit ? 76 : 52)),
    buyerModifiers: Number(seed.buyerModifiers || modifiers || (urgent ? 5 : 3)),
    cpc: Number(seed.cpc || (b2b ? 8.5 : 3.2)),
    adDensity: Number(seed.adDensity || (b2b ? 7 : 4)),
    competitorMonetization: Number(seed.competitorMonetization || (b2b ? 82 : 58)),
    visibilityGap: Number(seed.visibilityGap || (aiFit ? 71 : 55)),
    painIntensity: Number(seed.painIntensity || (urgent ? 88 : 67)),
    executionFit: Number(seed.executionFit || (aiFit ? 92 : 72)),
    dataMode: seed.dataMode || 'estimated',
    sources: seed.sources || ['manual/estimated seed'],
    notes: seed.notes || 'MVP heuristic seed. Replace with DataForSEO, SerpApi, Search Console, GA4, or manual evidence.',
  };
}

function attachScore(opportunity) {
  return { ...opportunity, scoring: scoreOpportunity(opportunity) };
}

module.exports = {
  WEIGHTS,
  BUYER_WORDS,
  clamp,
  inferBuyerModifiers,
  normalizeSearchDemand,
  normalizeBuyerIntent,
  normalizeCpcAdDensity,
  scoreOpportunity,
  opportunityFromSeed,
  attachScore,
};

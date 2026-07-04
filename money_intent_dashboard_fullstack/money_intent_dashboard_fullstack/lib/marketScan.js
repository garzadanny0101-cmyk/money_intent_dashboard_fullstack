'use strict';

const { attachScore, opportunityFromSeed } = require('./scoring');

const FREE_STACK = Object.freeze([
  { name: 'Google Search Console', use: 'Owned-site clicks, impressions, CTR, average position', cost: 'free', status: 'connect when verified' },
  { name: 'GA4', use: 'Conversions, engagement, page quality signals', cost: 'free', status: 'manual/export until connected' },
  { name: 'Google Trends', use: 'Manual/export demand direction', cost: 'free', status: 'manual/export' },
  { name: 'Bing Webmaster Tools', use: 'Secondary search visibility and indexing checks', cost: 'free', status: 'manual/export' },
  { name: 'Reddit JSON/manual scans', use: 'Pain language and niche complaints', cost: 'free', status: 'manual/limited' },
]);

const OPTIONAL_STACK = Object.freeze([
  { name: 'SerpApi', use: 'SERP and AI Overview checks', cost: 'low-cost optional', status: 'use after manual proof' },
  { name: 'DataForSEO', use: 'Keyword, SERP, CPC, competitor checks', cost: 'low-cost optional', status: 'use after manual proof' },
]);

function domainFromUrl(url = '') {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'unknown-domain';
  }
}

function classifyContentGap(item = {}) {
  const text = `${item.title || ''} ${item.snippet || ''}`.toLowerCase();
  const gaps = [];
  if (!text.includes('pricing') && !text.includes('cost')) gaps.push('missing price intent');
  if (!text.includes('case study') && !text.includes('proof')) gaps.push('weak proof signal');
  if (!text.includes('schema') && !item.hasSchema) gaps.push('schema unknown');
  if (!text.includes('ai') && !text.includes('automation')) gaps.push('weak AI angle');
  return gaps.slice(0, 3);
}

function inferOfferAngle(query = '', item = {}) {
  const text = `${query} ${item.title || ''} ${item.snippet || ''}`.toLowerCase();
  if (text.includes('missed call') || text.includes('receptionist')) return 'speed-to-lead automation';
  if (text.includes('seo') || text.includes('geo') || text.includes('overview')) return 'AI search visibility audit';
  if (text.includes('appointment') || text.includes('booking')) return 'booking conversion system';
  if (text.includes('lead')) return 'lead capture and follow-up';
  return 'validation-first AI service';
}

function buildCompetitorRows(scanTargets = []) {
  return scanTargets.flatMap((target) => {
    const query = target.query || target.idea || target.niche || 'AI service demand';
    const manualResults = Array.isArray(target.manualResults) && target.manualResults.length
      ? target.manualResults
      : [
          {
            title: `${query} service provider`,
            url: `https://example.com/${encodeURIComponent(query.toLowerCase().replace(/\s+/g, '-'))}`,
            snippet: 'Estimated placeholder. Replace with manual SERP review or low-cost SERP API evidence.',
            sourceType: 'estimated',
          },
        ];

    return manualResults.slice(0, 5).map((item, index) => ({
      keyword: query,
      rank: index + 1,
      domain: domainFromUrl(item.url),
      title: item.title || query,
      url: item.url || '',
      snippet: item.snippet || '',
      sourceType: item.sourceType || target.sourceType || 'manual',
      contentAngle: item.contentAngle || inferOfferAngle(query, item),
      offerAngle: item.offerAngle || inferOfferAngle(query, item),
      gaps: classifyContentGap(item),
    }));
  });
}

function buildGeoRows(scanTargets = []) {
  return scanTargets.map((target) => {
    const cited = Array.isArray(target.aiOverviewCitations) ? target.aiOverviewCitations : [];
    return {
      query: target.query || target.idea || target.niche || 'AI service demand',
      aiOverviewPresent: Boolean(target.aiOverviewPresent),
      citedDomains: cited.map((url) => domainFromUrl(url)),
      sourceType: target.aiOverviewSource || target.sourceType || 'manual',
      geoGap: cited.length ? 'Track citation gap against these domains.' : 'No citation evidence yet. Run manual AI Overview check before paid tooling.',
    };
  });
}

function buildSeoRows(searchConsoleRows = []) {
  return searchConsoleRows.map((row) => {
    const clicks = Number(row.clicks || 0);
    const impressions = Number(row.impressions || 0);
    const previousClicks = Number(row.previousClicks || 0);
    const delta = clicks - previousClicks;
    return {
      page: row.page || row.url || 'unknown page',
      query: row.query || 'all queries',
      clicks,
      impressions,
      ctr: impressions ? Number((clicks / impressions).toFixed(4)) : Number(row.ctr || 0),
      position: Number(row.position || 0),
      movement: delta > 0 ? 'gaining' : delta < 0 ? 'losing' : 'flat',
      sourceType: row.sourceType || 'manual',
    };
  });
}

function buildOpportunities(scanTargets = []) {
  return scanTargets.map((target) => {
    const seed = opportunityFromSeed({
      idea: target.idea || target.query,
      niche: target.niche,
      keywords: target.keywords || [target.query].filter(Boolean),
      monthlySearches: target.monthlySearches,
      trendVelocity: target.trendVelocity,
      buyerModifiers: target.buyerModifiers,
      cpc: target.cpc,
      adDensity: target.adDensity,
      competitorMonetization: target.competitorMonetization,
      visibilityGap: target.aiVisibilityGap || target.visibilityGap,
      painIntensity: target.painIntensity,
      executionFit: target.executionFit,
      dataMode: target.sourceType || 'manual',
      sources: target.sources || ['market scan target'],
    });
    return attachScore(seed);
  });
}

function recommendNextAction(topOpportunity, geoRows, competitorRows) {
  if (!topOpportunity) return 'Add scan targets, then run a manual SERP and AI Overview check.';
  const hasGeoProof = geoRows.some((row) => row.aiOverviewPresent);
  const weakCompetitor = competitorRows.find((row) => row.gaps.length >= 2);
  if (!hasGeoProof) return `Manually check AI Overview / AI Mode for "${topOpportunity.niche}" before buying SERP API credits.`;
  if (weakCompetitor) return `Build a proof-backed page targeting "${weakCompetitor.keyword}" with clearer pricing, schema, and offer angle.`;
  return topOpportunity.scoring.nextAction;
}

function runMarketScan(input = {}) {
  const scanTargets = Array.isArray(input.scanTargets) && input.scanTargets.length
    ? input.scanTargets
    : [
        {
          idea: 'AI search visibility audit for local service businesses',
          niche: 'AI SEO / GEO services',
          query: 'AI SEO services for local business',
          keywords: ['AI SEO services', 'GEO audit', 'AI Overview optimization'],
          monthlySearches: 900,
          trendVelocity: 72,
          buyerModifiers: 5,
          cpc: 6.5,
          adDensity: 5,
          competitorMonetization: 72,
          aiVisibilityGap: 82,
          painIntensity: 78,
          executionFit: 88,
          sourceType: 'estimated',
          sources: ['default scanner seed'],
        },
      ];

  const opportunities = buildOpportunities(scanTargets).sort((a, b) => b.scoring.score - a.scoring.score);
  const competitorWatch = buildCompetitorRows(scanTargets);
  const geoChecks = buildGeoRows(scanTargets);
  const seoRows = buildSeoRows(input.searchConsoleRows || []);
  const topOpportunity = opportunities[0];

  return {
    id: `scan_${Date.now()}`,
    scannedAt: new Date().toISOString(),
    sourcePolicy: 'No ranking guarantees. Estimates are not proof. Paid APIs unlock only after manual scans prove value.',
    stack: { free: FREE_STACK, optional: OPTIONAL_STACK },
    summary: {
      targetCount: scanTargets.length,
      opportunityCount: opportunities.length,
      competitorCount: competitorWatch.length,
      aiOverviewPresentCount: geoChecks.filter((row) => row.aiOverviewPresent).length,
      seoRows: seoRows.length,
      topScore: topOpportunity?.scoring.score || 0,
      topNiche: topOpportunity?.niche || null,
      nextAction: recommendNextAction(topOpportunity, geoChecks, competitorWatch),
    },
    opportunities,
    competitorWatch,
    geoChecks,
    seo: {
      status: seoRows.length ? 'manual/imported rows' : 'connect Search Console after site verification',
      rows: seoRows,
    },
    knownAssumedUnknownUntested: {
      known: ['Search Console is the free owned-site truth source once verified.', 'AI Overview inclusion has no special markup requirement.'],
      assumed: ['Manual/default scan targets are directionally useful for first validation.'],
      unknown: ['True keyword volume, CPC, and AI Overview citation frequency until live/manual evidence is added.'],
      untested: ['Paid SERP API ROI and repeatable ranking gains.'],
    },
  };
}

module.exports = {
  FREE_STACK,
  OPTIONAL_STACK,
  domainFromUrl,
  classifyContentGap,
  runMarketScan,
};

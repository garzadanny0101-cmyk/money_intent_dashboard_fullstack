'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { domainFromUrl, classifyContentGap, runMarketScan } = require('../lib/marketScan');

test('domainFromUrl extracts comparable domains', () => {
  assert.equal(domainFromUrl('https://www.example.com/service/page'), 'example.com');
  assert.equal(domainFromUrl('not a url'), 'unknown-domain');
});

test('classifyContentGap labels weak competitor evidence', () => {
  const gaps = classifyContentGap({
    title: 'AI SEO agency',
    snippet: 'We help businesses grow.',
  });
  assert.ok(gaps.includes('missing price intent'));
  assert.ok(gaps.length > 0);
});

test('runMarketScan returns scanner sections and guardrails', () => {
  const scan = runMarketScan({
    scanTargets: [
      {
        idea: 'AI Overview optimization for plumbers',
        niche: 'Plumbers',
        query: 'AI Overview optimization for plumbers',
        keywords: ['AI Overview plumbers', 'plumber SEO AI'],
        monthlySearches: 1200,
        trendVelocity: 70,
        buyerModifiers: 5,
        cpc: 7.5,
        adDensity: 6,
        competitorMonetization: 74,
        aiVisibilityGap: 82,
        painIntensity: 76,
        executionFit: 88,
        aiOverviewPresent: true,
        aiOverviewCitations: ['https://www.competitor.com/ai-seo'],
        sourceType: 'manual',
      },
    ],
    searchConsoleRows: [
      { page: '/ai-seo', query: 'ai seo', clicks: 4, previousClicks: 2, impressions: 100, position: 12.4, sourceType: 'manual' },
    ],
  });

  assert.equal(scan.summary.targetCount, 1);
  assert.equal(scan.summary.aiOverviewPresentCount, 1);
  assert.equal(scan.seo.rows[0].movement, 'gaining');
  assert.ok(scan.sourcePolicy.includes('No ranking guarantees'));
});

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { scoreOpportunity, opportunityFromSeed, inferBuyerModifiers } = require('../lib/scoring');
const { routeSkill } = require('../lib/router');

test('buyer modifier inference detects commercial intent words', () => {
  const count = inferBuyerModifiers('best AI receptionist pricing for roofers near me quote');
  assert.ok(count >= 4);
});

test('scoreOpportunity returns bounded score and visible factors', () => {
  const result = scoreOpportunity({
    idea: 'AI missed-call receptionist for roofers',
    monthlySearches: 4200,
    trendVelocity: 78,
    buyerModifiers: 7,
    cpc: 9.4,
    adDensity: 8,
    competitorMonetization: 86,
    visibilityGap: 74,
    painIntensity: 92,
    executionFit: 93,
    dataMode: 'estimated',
  });
  assert.ok(result.score >= 0 && result.score <= 100);
  assert.ok(result.confidence >= 20 && result.confidence <= 96);
  assert.equal(typeof result.factors.searchDemand, 'number');
  assert.equal(typeof result.nextAction, 'string');
});

test('opportunityFromSeed creates an inferred opportunity', () => {
  const opp = opportunityFromSeed({ niche: 'HVAC', keywords: ['emergency HVAC near me'] });
  assert.equal(opp.niche, 'HVAC');
  assert.ok(Array.isArray(opp.keywords));
});

test('routeSkill chooses missed-call receptionist for speed-to-lead request', () => {
  const routed = routeSkill({ goal: 'Build a speed to lead missed call AI receptionist for HVAC companies' });
  assert.equal(routed.bestSkill.id, 'ai-missed-call-receptionist');
  assert.ok(routed.moneyTieIn.length > 10);
});

'use strict';

const SKILLS = [
  {
    id: 'ai-local-business-audit',
    name: 'AI Local Business Audit Skill',
    trigger: ['local', 'audit', 'business', 'prospect', 'google business', 'lead gap'],
    bestFor: 'Fast, non-spammy SMB prospecting and narrow AI pilot discovery.',
    moneyTieIn: 'Free/low-cost audit → paid pilot → monthly retainer.',
    support: ['ai-missed-call-receptionist', 'ai-offer-builder'],
  },
  {
    id: 'ai-missed-call-receptionist',
    name: 'AI Missed-Call Receptionist Skill',
    trigger: ['missed call', 'receptionist', 'speed to lead', 'phone', 'after hours', 'booking'],
    bestFor: 'Service businesses losing calls, appointment requests, or follow-up speed.',
    moneyTieIn: '7-day receptionist pilot → support/optimization retainer.',
    support: ['ai-lead-intake', 'ai-follow-up-sequence'],
  },
  {
    id: 'ai-offer-builder',
    name: 'AI Offer Builder Skill',
    trigger: ['offer', 'package', 'sell', 'price', 'cta', 'retainer'],
    bestFor: 'Turning a raw service idea into a bounded, testable offer.',
    moneyTieIn: 'Cleaner offer → higher outreach replies and faster close testing.',
    support: ['ai-sales-script', 'qa-qc-accuracy-enforcement'],
  },
  {
    id: 'prompt-contract-builder',
    name: 'Prompt Contract Builder Skill',
    trigger: ['prompt', 'contract', 'parse', 'messy', 'instructions', 'workflow prompt'],
    bestFor: 'Converting scattered requests into reusable execution contracts.',
    moneyTieIn: 'Productize repeatable prompts/workflows for clients or internal systems.',
    support: ['qa-qc-accuracy-enforcement', 'project-plan-builder'],
  },
  {
    id: 'qa-qc-accuracy-enforcement',
    name: 'QA/QC Accuracy Enforcement Skill',
    trigger: ['qc', 'qa', 'proof', 'accuracy', 'red team', 'sale-ready', 'audit'],
    bestFor: 'Checking proof boundaries, claims, cognitive load, and ship/stop readiness.',
    moneyTieIn: 'Protects reputation, refunds, and client trust before launch.',
    support: ['skill-eval-harness', 'prompt-contract-builder'],
  },
  {
    id: 'ai-revenue-workflow-mapper',
    name: 'AI Revenue Workflow Mapper Skill',
    trigger: ['revenue', 'workflow', 'leakage', 'lead flow', 'sales process', 'bottleneck'],
    bestFor: 'Mapping how attention turns into revenue and where AI should intervene.',
    moneyTieIn: 'Sells strategy before tools and avoids automating low-value tasks.',
    support: ['ai-local-business-audit', 'ai-missed-call-receptionist'],
  },
];

function scoreSkill(skill, text) {
  const lower = String(text || '').toLowerCase();
  return skill.trigger.reduce((sum, term) => sum + (lower.includes(term) ? 1 : 0), 0);
}

function routeSkill(input = {}) {
  const text = `${input.goal || ''} ${input.audience || ''} ${input.platform || ''} ${input.currentAsset || ''} ${input.desiredOutput || ''} ${input.moneyGoal || ''}`;
  const ranked = SKILLS
    .map((skill) => ({ ...skill, matchScore: scoreSkill(skill, text) }))
    .sort((a, b) => b.matchScore - a.matchScore);

  const best = ranked[0].matchScore > 0 ? ranked[0] : SKILLS.find((s) => s.id === 'ai-revenue-workflow-mapper');
  const supportSkills = (best.support || [])
    .map((id) => SKILLS.find((skill) => skill.id === id))
    .filter(Boolean);

  return {
    bestSkill: best,
    whyItFits: best.bestFor,
    supportSkills,
    missingInput: ['goal', 'audience', 'desiredOutput'].filter((k) => !input[k]),
    fastestUsefulOutput: best.id === 'ai-missed-call-receptionist'
      ? 'A narrow missed-call flow, escalation rules, pilot metrics, and client-facing offer.'
      : best.id === 'prompt-contract-builder'
        ? 'A copy/paste-ready prompt contract with QA gates, stop rule, and example output.'
        : 'A one-page audit/offer/workflow that can be used for validation today.',
    moneyTieIn: best.moneyTieIn,
    whatNotToDo: 'Do not build a broad platform or make unsupported ROI claims before validation evidence exists.',
    nextAction: 'Run the selected skill on one niche and push the result into the Opportunity Radar.',
  };
}

module.exports = { SKILLS, routeSkill };

'use strict';

const state = { dashboard: null, filter: '' };
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
  return res.json();
}

function metric(label, value, note = '') {
  return `<article class="metric-card"><div class="metric-label">${escapeHtml(label)}</div><div class="metric-value">${escapeHtml(value)}</div><div class="metric-note">${escapeHtml(note)}</div></article>`;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>'"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
}

function renderMetrics(d) {
  const s = d.summary;
  const latestScan = d.latestMarketScan;
  $('#metrics').innerHTML = [
    metric('Top score', `${s.topScore}/100`, `${s.topNiche || 'No niche'} leads today`),
    metric('Opportunities', s.opportunityCount, 'Ranked by money intent'),
    metric('Avg confidence', `${s.avgConfidence}%`, 'Estimated/manual until live data connected'),
    metric('Last scan', latestScan ? new Date(latestScan.scannedAt).toLocaleString() : 'Not run', 'SEO / GEO / AI Overview scanner'),
  ].join('');
  $('#modePill').textContent = d.settings.mode;
}

function drawChart(opportunities) {
  const canvas = $('#scoreChart');
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(0,0,0,.08)';
  ctx.fillRect(0, 0, w, h);
  const top = opportunities.slice(0, 6);
  const barGap = 18;
  const left = 32;
  const bottom = 48;
  const barW = (w - left * 2 - barGap * (top.length - 1)) / Math.max(top.length, 1);
  ctx.font = '14px system-ui';
  ctx.textAlign = 'center';
  top.forEach((opp, i) => {
    const x = left + i * (barW + barGap);
    const score = opp.scoring.score;
    const barH = ((h - bottom - 24) * score) / 100;
    const y = h - bottom - barH;
    const grad = ctx.createLinearGradient(0, y, 0, h - bottom);
    grad.addColorStop(0, getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
    grad.addColorStop(1, 'rgba(255,255,255,.07)');
    ctx.fillStyle = grad;
    roundRect(ctx, x, y, barW, barH, 16);
    ctx.fill();
    ctx.fillStyle = 'rgba(234,255,248,.96)';
    ctx.fillText(score, x + barW / 2, y - 8);
    ctx.fillStyle = 'rgba(147,183,173,.95)';
    ctx.fillText(String(opp.niche).slice(0, 12), x + barW / 2, h - 18);
  });
}

function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function renderSources(d) {
  $('#sourceStatus').innerHTML = d.dataSources.adapters.map((a) => `
    <div class="source-item">
      <strong>${escapeHtml(a.name)}</strong>
      <p>${a.configured ? 'Configured/active' : 'Not configured'} - ${escapeHtml(a.status)}</p>
    </div>
  `).join('') + `<div class="callout">${escapeHtml(d.dataSources.truthRule)}</div>`;
}

function renderMarketScan(d) {
  const scan = d.latestMarketScan;
  if (!scan) {
    $('#scanSummary').innerHTML = '<div class="callout">No market scan yet. Click Run Market Scan to score saved prompts, competitor gaps, GEO checks, and SEO source status.</div>';
    $('#geoChecks').innerHTML = '<div class="mini-card">Awaiting scan.</div>';
    $('#competitorWatch').innerHTML = '<div class="mini-card">Awaiting scan.</div>';
    $('#seoStatus').innerHTML = '<div class="mini-card">Search Console connects after site verification.</div>';
    return;
  }

  $('#scanStatus').textContent = scan.summary.topNiche || 'scanned';
  $('#scanSummary').innerHTML = `
    <div class="scan-kpis">
      <div><strong>${escapeHtml(scan.summary.topScore)}</strong><span>top score</span></div>
      <div><strong>${escapeHtml(scan.summary.targetCount)}</strong><span>targets</span></div>
      <div><strong>${escapeHtml(scan.summary.competitorCount)}</strong><span>competitors</span></div>
      <div><strong>${escapeHtml(scan.summary.aiOverviewPresentCount)}</strong><span>AI Overview hits</span></div>
    </div>
    <div class="callout">${escapeHtml(scan.summary.nextAction)}</div>
  `;

  $('#geoChecks').innerHTML = scan.geoChecks.map((row) => `
    <div class="mini-card">
      <strong>${escapeHtml(row.query)}</strong>
      <p>${row.aiOverviewPresent ? 'AI Overview seen' : 'No AI Overview proof yet'} - ${escapeHtml(row.sourceType)}</p>
      <p>${escapeHtml(row.geoGap)}</p>
    </div>
  `).join('');

  $('#competitorWatch').innerHTML = scan.competitorWatch.slice(0, 5).map((row) => `
    <div class="mini-card">
      <strong>${escapeHtml(row.domain)}</strong>
      <p>${escapeHtml(row.keyword)} - ${escapeHtml(row.sourceType)}</p>
      <p>${escapeHtml(row.gaps.join(', ') || 'No gap labeled')}</p>
    </div>
  `).join('');

  $('#seoStatus').innerHTML = `
    <div class="mini-card">
      <strong>${escapeHtml(scan.seo.status)}</strong>
      <p>${escapeHtml(scan.sourcePolicy)}</p>
    </div>
    ${scan.seo.rows.slice(0, 3).map((row) => `
      <div class="mini-card">
        <strong>${escapeHtml(row.page)}</strong>
        <p>${escapeHtml(row.query)} - ${escapeHtml(row.movement)} - pos ${escapeHtml(row.position)}</p>
      </div>
    `).join('')}
  `;
}

function renderOpportunities() {
  const d = state.dashboard;
  const filter = state.filter.toLowerCase();
  const opportunities = d.opportunities.filter((opp) => JSON.stringify(opp).toLowerCase().includes(filter));
  $('#opportunityList').innerHTML = opportunities.map((opp) => {
    const s = opp.scoring;
    const factors = Object.entries(s.factors)
      .map(([k, v]) => `<span class="factor">${escapeHtml(k)}: ${escapeHtml(v)}</span>`).join('');
    return `
      <article class="opp-card">
        <div class="score-badge">${escapeHtml(s.score)}</div>
        <div>
          <div class="opp-title">${escapeHtml(opp.idea)}</div>
          <div class="opp-meta">${escapeHtml(opp.niche)} - ${escapeHtml(s.grade)} grade - confidence ${escapeHtml(s.confidence)}% - ${escapeHtml(s.truthLabel)}</div>
          <div class="opp-factors">${factors}</div>
        </div>
        <div class="next-action">${escapeHtml(s.nextAction)}</div>
      </article>
    `;
  }).join('') || '<div class="callout">No opportunities match that filter.</div>';

  const top = d.opportunities[0];
  $('#topAction').textContent = top ? `Best move now: ${top.scoring.nextAction}` : 'No opportunity loaded.';
}

function renderWorklist(d) {
  $('#worklist').innerHTML = d.worklist.map((item) => `
    <label class="work-item ${item.done ? 'done' : ''}">
      <input type="checkbox" data-work-id="${escapeHtml(item.id)}" ${item.done ? 'checked' : ''} />
      <span><strong>${escapeHtml(item.priority)}</strong><br>${escapeHtml(item.task)}</span>
    </label>
  `).join('');
  $$('[data-work-id]').forEach((box) => box.addEventListener('change', async (event) => {
    await api(`/api/worklist?id=${encodeURIComponent(event.target.dataset.workId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ done: event.target.checked }),
    });
    await loadDashboard();
  }));
}

function promptContractText(d) {
  return `Prompt Name: DG Money Intent Dashboard Operator\n\nUse Case:\nTurn any niche, keyword, domain idea, service idea, or competitor into a buyer-intent score and validation worklist.\n\nGoal:\nFind repeated buyer pain + active search demand + willingness to pay + weak competition + fast execution path.\n\nInputs Needed:\n- Idea/niche\n- Keywords\n- Buyer/audience\n- Location, if local\n- Known competitors\n- Source data: live/manual/estimated\n\nOutput Contract:\n1. Money Intent Score 0-100\n2. Factor breakdown\n3. Confidence and truth label\n4. Visibility gap\n5. Best offer angle\n6. Next best action\n7. Known / Assumed / Unknown / Untested\n\nQA/QC Gates:\n- No fake proof\n- No exact claims from estimates\n- Every metric has a source label and timestamp\n- One clear next action\n- Reject weak ideas fast\n\nStop Rule:\nStop expanding when the dashboard can answer: what should I test next, why, who is already winning, and what action should I take today?\n\nCurrent Target Market:\n${d.settings.targetMarket}`;
}

function renderPrompt(d) {
  $('#promptContract').textContent = promptContractText(d);
}

function render(d) {
  renderMetrics(d);
  drawChart(d.opportunities);
  renderSources(d);
  renderMarketScan(d);
  renderOpportunities();
  renderWorklist(d);
  renderPrompt(d);
}

async function loadDashboard() {
  state.dashboard = await api('/api/dashboard');
  render(state.dashboard);
}

function formObject(form) {
  const data = Object.fromEntries(new FormData(form).entries());
  for (const [key, value] of Object.entries(data)) {
    if (['monthlySearches', 'trendVelocity', 'cpc', 'adDensity', 'painIntensity'].includes(key) && value !== '') data[key] = Number(value);
  }
  if (data.keywords) data.keywords = data.keywords.split(',').map((x) => x.trim()).filter(Boolean);
  return data;
}

function setupEvents() {
  $('#runScanBtn').addEventListener('click', async () => {
    const btn = $('#runScanBtn');
    btn.disabled = true;
    btn.textContent = 'Scanning...';
    try {
      await api('/api/market-scan/run', { method: 'POST', body: JSON.stringify({}) });
      await loadDashboard();
    } finally {
      btn.disabled = false;
      btn.textContent = 'Run Market Scan';
    }
  });
  $('#refreshBtn').addEventListener('click', loadDashboard);
  $('#searchBox').addEventListener('input', (event) => {
    state.filter = event.target.value;
    renderOpportunities();
  });
  $('#ideaForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    await api('/api/opportunities', { method: 'POST', body: JSON.stringify(formObject(event.currentTarget)) });
    event.currentTarget.reset();
    await loadDashboard();
  });
  $('#routerForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const goal = new FormData(event.currentTarget).get('goal');
    const result = await api('/api/route-skill', { method: 'POST', body: JSON.stringify({ goal, desiredOutput: goal }) });
    $('#routerOutput').innerHTML = `
      <strong>${escapeHtml(result.bestSkill.name)}</strong>
      <p>${escapeHtml(result.whyItFits)}</p>
      <p><strong>Money tie-in:</strong> ${escapeHtml(result.moneyTieIn)}</p>
      <p><strong>Next action:</strong> ${escapeHtml(result.nextAction)}</p>
    `;
  });
  $$('.switcher-btn').forEach((btn) => btn.addEventListener('click', () => {
    $$('.switcher-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    document.documentElement.dataset.theme = btn.dataset.theme;
    drawChart(state.dashboard?.opportunities || []);
  }));
}

setupEvents();
loadDashboard().catch((err) => {
  document.body.insertAdjacentHTML('afterbegin', `<div class="callout" style="margin:16px">Dashboard failed to load: ${escapeHtml(err.message)}</div>`);
});

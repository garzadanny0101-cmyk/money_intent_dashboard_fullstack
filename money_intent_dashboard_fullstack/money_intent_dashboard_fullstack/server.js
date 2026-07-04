'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');
const { attachScore, scoreOpportunity, opportunityFromSeed } = require('./lib/scoring');
const { SKILLS, routeSkill } = require('./lib/router');
const { runMarketScan } = require('./lib/marketScan');

const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DB_PATH = path.join(ROOT, 'data', 'db.json');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function readDb() {
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
}

function writeDb(db) {
  db.settings.updatedAt = new Date().toISOString();
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

function ensureDbShape(db) {
  db.opportunities = Array.isArray(db.opportunities) ? db.opportunities : [];
  db.worklist = Array.isArray(db.worklist) ? db.worklist : [];
  db.aiPrompts = Array.isArray(db.aiPrompts) ? db.aiPrompts : [];
  db.scanTargets = Array.isArray(db.scanTargets) ? db.scanTargets : [];
  db.marketScans = Array.isArray(db.marketScans) ? db.marketScans : [];
  return db;
}

function send(res, status, payload, type = 'application/json; charset=utf-8') {
  const body = type.includes('json') ? JSON.stringify(payload, null, 2) : payload;
  res.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

function notFound(res) {
  send(res, 404, { error: 'Not found' });
}

function badRequest(res, message) {
  send(res, 400, { error: message });
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1_000_000) {
        reject(new Error('Request body too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch (err) {
        reject(new Error('Invalid JSON body'));
      }
    });
  });
}

function safeStaticPath(urlPath) {
  const normalized = path.normalize(decodeURIComponent(urlPath)).replace(/^([/\\])+/, '');
  const filePath = path.join(PUBLIC_DIR, normalized === '' ? 'index.html' : normalized);
  if (!filePath.startsWith(PUBLIC_DIR)) return null;
  return filePath;
}

function exportCsv(opportunities) {
  const headers = ['id', 'idea', 'niche', 'score', 'grade', 'confidence', 'truthLabel', 'nextAction'];
  const rows = opportunities.map((opp) => {
    const s = opp.scoring || attachScore(opp).scoring;
    const values = [opp.id, opp.idea, opp.niche, s.score, s.grade, s.confidence, s.truthLabel, s.nextAction];
    return values.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',');
  });
  return `${headers.join(',')}\n${rows.join('\n')}\n`;
}

function dataSourceStatus() {
  return {
    mode: 'local-first MVP',
    adapters: [
      { name: 'Manual/estimated seed data', configured: true, status: 'active' },
      { name: 'DataForSEO', configured: Boolean(process.env.DATAFORSEO_LOGIN && process.env.DATAFORSEO_PASSWORD), status: process.env.DATAFORSEO_LOGIN ? 'ready placeholder' : 'not configured' },
      { name: 'SerpApi', configured: Boolean(process.env.SERPAPI_KEY), status: process.env.SERPAPI_KEY ? 'ready placeholder' : 'not configured' },
      { name: 'Google Search Console / GA4', configured: false, status: 'connect after owned site exists' },
    ],
    truthRule: 'Live API adapters are intentionally not called unless credentials are configured. MVP values remain labeled estimated/manual.',
  };
}

async function api(req, res, pathname, searchParams) {
  const db = ensureDbShape(readDb());

  if (req.method === 'GET' && pathname === '/api/health') {
    return send(res, 200, {
      ok: true,
      app: 'DG Money Intent Dashboard',
      version: db.settings.version,
      time: new Date().toISOString(),
      dataSources: dataSourceStatus(),
    });
  }

  if (req.method === 'GET' && pathname === '/api/dashboard') {
    const opportunities = db.opportunities.map(attachScore).sort((a, b) => b.scoring.score - a.scoring.score);
    return send(res, 200, {
      settings: db.settings,
      summary: {
        opportunityCount: opportunities.length,
        topScore: opportunities[0]?.scoring.score ?? 0,
        topNiche: opportunities[0]?.niche ?? null,
        avgConfidence: opportunities.length ? Math.round(opportunities.reduce((sum, o) => sum + o.scoring.confidence, 0) / opportunities.length) : 0,
      },
      opportunities,
      worklist: db.worklist,
      skills: SKILLS,
      aiPrompts: db.aiPrompts,
      scanTargets: db.scanTargets,
      latestMarketScan: db.marketScans[0] || null,
      dataSources: dataSourceStatus(),
    });
  }

  if (req.method === 'GET' && pathname === '/api/opportunities') {
    return send(res, 200, db.opportunities.map(attachScore).sort((a, b) => b.scoring.score - a.scoring.score));
  }

  if (req.method === 'POST' && pathname === '/api/opportunities') {
    const body = await parseBody(req);
    if (!body.idea && !body.niche) return badRequest(res, 'Provide at least idea or niche.');
    const seeded = opportunityFromSeed(body);
    db.opportunities.push(seeded);
    writeDb(db);
    return send(res, 201, attachScore(seeded));
  }

  if (req.method === 'POST' && pathname === '/api/score') {
    const body = await parseBody(req);
    return send(res, 200, scoreOpportunity(body));
  }

  if (req.method === 'POST' && pathname === '/api/analyze') {
    const body = await parseBody(req);
    if (!body.niche && !body.idea) return badRequest(res, 'Provide a niche or idea to analyze.');
    const opportunity = opportunityFromSeed({ ...body, dataMode: body.dataMode || 'inferred' });
    const scored = attachScore(opportunity);
    return send(res, 200, {
      opportunity: scored,
      promptContract: {
        goal: `Validate ${opportunity.idea}`,
        deliverable: 'Buyer-intent score, proof labels, next action, and outreach validation queue.',
        constraints: ['No fake proof', 'Use source labels', 'Validate with real outreach before build spend'],
        stopRule: 'Stop expanding when the next action is clear enough to test with 25 prospects.',
      },
    });
  }

  if (req.method === 'GET' && pathname === '/api/market-scans') {
    return send(res, 200, db.marketScans);
  }

  if (req.method === 'POST' && pathname === '/api/market-scan/run') {
    const body = await parseBody(req);
    const scan = runMarketScan({
      scanTargets: body.scanTargets || db.scanTargets,
      searchConsoleRows: body.searchConsoleRows || [],
    });
    db.marketScans.unshift(scan);
    db.marketScans = db.marketScans.slice(0, 20);

    const existingIds = new Set(db.opportunities.map((opp) => opp.id));
    for (const opportunity of scan.opportunities) {
      if (!existingIds.has(opportunity.id)) db.opportunities.push(opportunity);
    }

    writeDb(db);
    return send(res, 201, scan);
  }

  if (req.method === 'GET' && pathname === '/api/skills') {
    return send(res, 200, SKILLS);
  }

  if (req.method === 'POST' && pathname === '/api/route-skill') {
    const body = await parseBody(req);
    return send(res, 200, routeSkill(body));
  }

  if (req.method === 'GET' && pathname === '/api/worklist') {
    return send(res, 200, db.worklist);
  }

  if (req.method === 'PATCH' && pathname === '/api/worklist') {
    const id = searchParams.get('id');
    const body = await parseBody(req);
    const item = db.worklist.find((w) => w.id === id);
    if (!item) return notFound(res);
    if (typeof body.done === 'boolean') item.done = body.done;
    if (body.task) item.task = String(body.task).slice(0, 400);
    if (body.priority) item.priority = String(body.priority).slice(0, 80);
    writeDb(db);
    return send(res, 200, item);
  }

  if (req.method === 'GET' && pathname === '/api/export/opportunities.json') {
    return send(res, 200, db.opportunities.map(attachScore));
  }

  if (req.method === 'GET' && pathname === '/api/export/opportunities.csv') {
    return send(res, 200, exportCsv(db.opportunities.map(attachScore)), 'text/csv; charset=utf-8');
  }

  return notFound(res);
}

function serveStatic(req, res, pathname) {
  const filePath = safeStaticPath(pathname);
  if (!filePath) return notFound(res);
  const finalPath = fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()
    ? path.join(filePath, 'index.html')
    : filePath;
  if (!fs.existsSync(finalPath)) return notFound(res);
  const ext = path.extname(finalPath).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': type,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  fs.createReadStream(finalPath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const parsed = new URL(req.url, `http://${req.headers.host}`);
    if (parsed.pathname.startsWith('/api/')) {
      return await api(req, res, parsed.pathname, parsed.searchParams);
    }
    return serveStatic(req, res, parsed.pathname);
  } catch (err) {
    return send(res, 500, { error: err.message || 'Server error' });
  }
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`DG Money Intent Dashboard running at http://localhost:${PORT}`);
  });
}

module.exports = { server, exportCsv, dataSourceStatus };

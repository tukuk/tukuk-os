'use strict';

const axios = require('axios');
const config = require('./config');
const { attachGuard } = require('./outbound');

const ENDPOINT = 'https://api.cloudflare.com/client/v4/radar/http/summary/device_type';
const CACHE_TTL = 60 * 60 * 1000;
const STALE_TTL = 6 * 60 * 60 * 1000;
const http = axios.create({
  timeout: 8000,
  headers: { 'User-Agent': 'TukukOS-Cloudflare-Radar/1.0 (+https://tukuk.org)' },
});
attachGuard(http, { name: 'cloudflare-radar', budgetMs: 8000, cooldownMs: 60000 });

let cached = null;

function normaliseSummary(payload) {
  const result = payload && payload.success && payload.result;
  const source = result && result.summary_0;
  if (!source || typeof source !== 'object') throw new Error('invalid Cloudflare Radar response');
  const distribution = {};
  for (const key of ['desktop', 'mobile', 'other']) {
    const value = Number(source[key]);
    distribution[key] = Number.isFinite(value) ? value : null;
  }
  if (Object.values(distribution).every((value) => value === null)) throw new Error('invalid Cloudflare Radar response');
  const meta = result.meta || {};
  const range = Array.isArray(meta.dateRange) ? meta.dateRange[0] : meta.dateRange;
  return {
    distribution,
    updatedAt: typeof meta.lastUpdated === 'string' ? meta.lastUpdated : null,
    dateRange: range && typeof range === 'object' ? range : null,
  };
}

async function getSummary(options = {}) {
  const token = options.token === undefined ? config.cloudflareRadar.apiToken : options.token;
  const licenseOk = options.licenseOk === undefined ? config.cloudflareRadar.licenseOk : options.licenseOk;
  if (!String(token || '').trim()) return { available: false, reason: 'token_required' };
  if (!licenseOk) return { available: false, reason: 'license_not_confirmed' };

  const now = Date.now();
  if (cached && now < cached.expiresAt) return { available: true, ...cached.data, cached: true, stale: false };

  const client = options.client || http;
  try {
    const response = await client.get(ENDPOINT, {
      params: { dateRange: '1d', format: 'JSON' },
      headers: { Authorization: `Bearer ${String(token).trim()}` },
    });
    const data = normaliseSummary(response.data);
    cached = { data, expiresAt: now + CACHE_TTL, staleUntil: now + STALE_TTL };
    return { available: true, ...data, cached: false, stale: false };
  } catch {
    if (cached && now < cached.staleUntil) return { available: true, ...cached.data, cached: true, stale: true };
    throw new Error('Cloudflare Radar request failed');
  }
}

function clearCache() {
  cached = null;
}

module.exports = { getSummary, normaliseSummary, clearCache, ENDPOINT, CACHE_TTL, STALE_TTL };
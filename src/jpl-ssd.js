'use strict';

const axios = require('axios');
const { attachGuard } = require('./outbound');

const BASE_URL = 'https://ssd-api.jpl.nasa.gov';
const CAD_VERSION = '1.5';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const STALE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const COOLDOWN_MS = 60 * 1000;
const USER_AGENT = 'Tukuk-OS-JPL-SSD/1.0 (+mailto:contact@tukuk.org)';
const http = axios.create({
  timeout: 12000,
  headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
});
attachGuard(http, { name: 'jpl-ssd', budgetMs: 12000, cooldownMs: COOLDOWN_MS });

const cache = new Map();
const pending = new Map();
let requestQueue = Promise.resolve();
let cooldownUntil = 0;

function finiteOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function normaliseCloseApproaches(payload) {
  const version = payload && payload.signature && String(payload.signature.version || '');
  if (!version) throw new Error('JPL CAD response has no signature version');
  if (!Array.isArray(payload.fields) || !Array.isArray(payload.data)) throw new Error('invalid JPL CAD response schema');
  const fields = payload.fields;
  const rows = payload.data;
  if (!['des', 'cd', 'dist'].every((field) => fields.includes(field))) throw new Error('unsupported JPL CAD response schema');
  const index = Object.fromEntries(fields.map((field, i) => [field, i]));
  const value = (row, field) => index[field] === undefined ? null : row[index[field]];
  const approaches = rows.map((row) => {
    if (!Array.isArray(row)) return null;
    const distanceAu = finiteOrNull(value(row, 'dist'));
    const velocityKmS = finiteOrNull(value(row, 'v_rel'));
    return {
      designation: String(value(row, 'des') || '').trim(),
      name: String(value(row, 'fullname') || value(row, 'des') || 'Unidentified small body').trim(),
      date: String(value(row, 'cd') || '').trim(),
      distanceAu,
      distanceKm: distanceAu === null ? null : Math.round(distanceAu * 149597870.7),
      velocityKmS,
      absoluteMagnitude: finiteOrNull(value(row, 'h')),
      diameterKm: finiteOrNull(value(row, 'diameter')),
    };
  }).filter((row) => row && (row.name || row.designation));

  return {
    count: finiteOrNull(payload.count) ?? approaches.length,
    generatedAt: new Date().toISOString(),
    signatureVersion: version,
    versionChanged: version !== CAD_VERSION,
    source: 'NASA/JPL SBDB Close Approach Data API',
    approaches,
  };
}

function normaliseSentry(payload) {
  const version = payload && payload.signature && String(payload.signature.version || '');
  if (!version) throw new Error('JPL Sentry response has no signature version');
  if (!Array.isArray(payload.data)) throw new Error('invalid JPL Sentry response schema');
  const raw = payload.data;
  const risks = raw.map((o) => ({
    id: String(o.id || ''),
    name: String(o.fullname || o.des || 'Unknown'),
    diameter_km: finiteOrNull(o.diameter),
    abs_mag: finiteOrNull(o.h),
    impact_years: String(o.range || ''),
    virtual_impactors: finiteOrNull(o.n_imp) || 0,
    cum_prob: finiteOrNull(o.ip) || 0,
    palermo: finiteOrNull(o.ps_cum) || 0,
    torino: finiteOrNull(o.ts_max) || 0,
    url: 'https://ssd.jpl.nasa.gov/tools/sentry_data.html',
  })).filter((risk) => risk.cum_prob > 0)
    .sort((a, b) => b.cum_prob - a.cum_prob)
    .slice(0, 40);
  return {
    count: risks.length,
    highest_prob: risks.length ? risks[0].cum_prob : 0,
    generatedAt: new Date().toISOString(),
    signatureVersion: version,
    source: 'NASA/JPL Sentry Risk Table',
    risks,
  };
}

function retryDelay(error) {
  const retryAfter = error && error.response && error.response.headers && error.response.headers['retry-after'];
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) return Math.max(COOLDOWN_MS, Math.min(seconds * 1000, 60 * 60 * 1000));
    const date = Date.parse(retryAfter);
    if (Number.isFinite(date)) return Math.max(COOLDOWN_MS, Math.min(date - Date.now(), 60 * 60 * 1000));
  }
  const status = Number(error && error.response && error.response.status);
  return status === 429 || status >= 500 ? 5 * 60 * 1000 : COOLDOWN_MS;
}

function queuedGet(url, params, client) {
  const selectedClient = client || http;
  const request = requestQueue.then(async () => {
    if (Date.now() < cooldownUntil) throw new Error('JPL SSD is cooling down after a failed request');
    try {
      const response = await selectedClient.get(url, {
        params,
        timeout: 12000,
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      });
      return response.data;
    } catch (error) {
      cooldownUntil = Date.now() + retryDelay(error);
      throw error;
    }
  });
  requestQueue = request.then(() => undefined, () => undefined);
  return request;
}

function readThrough(key, fetchData) {
  const now = Date.now();
  const saved = cache.get(key);
  if (saved && now < saved.expiresAt) {
    return Promise.resolve({ ...saved.data, cached: true, stale: false });
  }
  if (pending.has(key)) return pending.get(key);

  const task = (async () => {
    try {
      const data = await fetchData();
      const fetchedAt = Date.now();
      cache.set(key, { data, expiresAt: fetchedAt + CACHE_TTL_MS, staleUntil: fetchedAt + STALE_TTL_MS });
      return { ...data, cached: false, stale: false };
    } catch (error) {
      const previous = cache.get(key);
      if (previous && Date.now() < previous.staleUntil) {
        return { ...previous.data, cached: true, stale: true, staleAt: previous.data.generatedAt };
      }
      throw error;
    } finally {
      pending.delete(key);
    }
  })();
  pending.set(key, task);
  return task;
}

function getCloseApproaches({ client } = {}) {
  return readThrough('cad:earth:next60d:0.05au', async () => {
    const payload = await queuedGet(`${BASE_URL}/cad.api`, {
      'date-min': 'now',
      'date-max': '+60',
      'dist-max': '0.05',
      sort: 'date',
      fullname: 'true',
      limit: '40',
    }, client);
    return normaliseCloseApproaches(payload);
  });
}

function getSentryRisk({ client } = {}) {
  return readThrough('sentry:current', async () => {
    const payload = await queuedGet(`${BASE_URL}/sentry.api`, {}, client);
    return normaliseSentry(payload);
  });
}

function clearCache() {
  cache.clear();
  pending.clear();
  cooldownUntil = 0;
}

module.exports = {
  getCloseApproaches,
  getSentryRisk,
  normaliseCloseApproaches,
  normaliseSentry,
  clearCache,
  CACHE_TTL_MS,
  STALE_TTL_MS,
  USER_AGENT,
};
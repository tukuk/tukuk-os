'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const radar = require('../src/cloudflare-radar');

const response = {
  success: true,
  result: {
    meta: {
      lastUpdated: '2026-11-29T12:00:00Z',
      dateRange: { startTime: '2026-11-28T12:00:00Z', endTime: '2026-11-29T12:00:00Z' },
    },
    summary_0: { desktop: '61.2', mobile: '38.4', other: '0.4' },
  },
};

test('Cloudflare Radar summaries normalize percentages and retain attribution metadata', () => {
  const out = radar.normaliseSummary(response);
  assert.deepEqual(out.distribution, { desktop: 61.2, mobile: 38.4, other: 0.4 });
  assert.equal(out.updatedAt, '2026-11-29T12:00:00Z');
  assert.deepEqual(out.dateRange, response.result.meta.dateRange);
  assert.throws(() => radar.normaliseSummary({ success: false }), /invalid Cloudflare Radar response/);
});

test('Cloudflare Radar is not requested without a token and explicit license opt-in', async () => {
  radar.clearCache();
  let calls = 0;
  const client = { get: async () => { calls += 1; return { data: response }; } };
  assert.deepEqual(await radar.getSummary({ token: '', licenseOk: true, client }), { available: false, reason: 'token_required' });
  assert.deepEqual(await radar.getSummary({ token: 'mock-radar-token', licenseOk: false, client }), { available: false, reason: 'license_not_confirmed' });
  assert.equal(calls, 0);
});

test('Cloudflare Radar requests the free daily aggregate server-side and caches it', async () => {
  radar.clearCache();
  const calls = [];
  const client = {
    get: async (url, options) => {
      calls.push({ url, options });
      return { data: response };
    },
  };
  const first = await radar.getSummary({ token: 'mock-radar-token', licenseOk: true, client });
  const second = await radar.getSummary({ token: 'mock-radar-token', licenseOk: true, client });
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /api\.cloudflare\.com\/client\/v4\/radar\/http\/summary\/device_type$/);
  assert.deepEqual(calls[0].options.params, { dateRange: '1d', format: 'JSON' });
  assert.equal(calls[0].options.headers.Authorization, 'Bearer mock-radar-token');
  assert.deepEqual(first.distribution, { desktop: 61.2, mobile: 38.4, other: 0.4 });
  assert.equal(first.cached, false);
  assert.equal(second.cached, true);
  assert.equal(JSON.stringify(first).includes('mock-radar-token'), false, 'the API token never enters the response');
  radar.clearCache();
});
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const jplSsd = require('../src/jpl-ssd');

const cadPayload = {
  signature: { version: '1.5', source: 'NASA/JPL SBDB Close Approach Data API' },
  count: 1,
  fields: ['des', 'orbit_id', 'jd', 'cd', 'dist', 'v_rel', 'h', 'diameter', 'fullname'],
  data: [['99942', '206', '2462240.4', '2029-Apr-13 21:46', '0.000254', '7.42', '19.7', '0.34', '99942 Apophis (2004 MN4)']],
};

test('JPL CAD records normalize named columns and require a version signature', () => {
  const result = jplSsd.normaliseCloseApproaches(cadPayload);
  assert.equal(result.signatureVersion, '1.5');
  assert.equal(result.versionChanged, false);
  assert.equal(result.approaches[0].name, '99942 Apophis (2004 MN4)');
  assert.equal(result.approaches[0].date, '2029-Apr-13 21:46');
  assert.equal(result.approaches[0].distanceAu, 0.000254);
  assert.equal(result.approaches[0].diameterKm, 0.34);
  assert.throws(() => jplSsd.normaliseCloseApproaches({ ...cadPayload, signature: undefined }), /signature version/);
  assert.throws(() => jplSsd.normaliseCloseApproaches({ ...cadPayload, fields: ['des'], data: [] }), /response schema/);
  assert.equal(jplSsd.normaliseCloseApproaches({ ...cadPayload, signature: { version: '99.0' } }).versionChanged, true);
});

test('JPL SSD calls use one serial server-side request and reuse the six-hour cache', async () => {
  jplSsd.clearCache();
  let active = 0;
  let maxActive = 0;
  const calls = [];
  const client = {
    get: async (url, options) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      calls.push({ url, options });
      await new Promise((resolve) => setTimeout(resolve, 15));
      active -= 1;
      return { data: url.endsWith('/cad.api') ? cadPayload : {
        signature: { version: '1.0', source: 'NASA/JPL Sentry API' },
        data: [],
      } };
    },
  };

  const [approaches, sentry] = await Promise.all([
    jplSsd.getCloseApproaches({ client }),
    jplSsd.getSentryRisk({ client }),
  ]);
  const cached = await jplSsd.getCloseApproaches({ client });
  assert.equal(maxActive, 1, 'JPL SSD endpoints must never be requested concurrently');
  assert.equal(calls.length, 2, 'the second CAD read must use cache');
  assert.equal(approaches.approaches.length, 1);
  assert.equal(sentry.risks.length, 0);
  assert.equal(cached.cached, true);
  assert.ok(calls.every(({ options }) => options.headers['User-Agent'].includes('mailto:')));
  assert.deepEqual(calls.find(({ url }) => url.endsWith('/cad.api')).options.params, {
    'date-min': 'now', 'date-max': '+60', 'dist-max': '0.05', sort: 'date', fullname: 'true', limit: '40',
  });
  jplSsd.clearCache();
});

test('JPL SSD rate limits trigger a cooldown without automatic retries', async () => {
  jplSsd.clearCache();
  let calls = 0;
  const client = {
    get: async () => {
      calls += 1;
      throw Object.assign(new Error('rate limited'), { response: { status: 429, headers: {} } });
    },
  };
  await assert.rejects(jplSsd.getCloseApproaches({ client }), /rate limited/);
  await assert.rejects(jplSsd.getCloseApproaches({ client }), /cooling down/);
  assert.equal(calls, 1, 'failed requests are not retried automatically');
  jplSsd.clearCache();
});
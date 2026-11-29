'use strict';
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { app } = require('../src/server');

let server = null;
let origin = '';

async function get(pathname) {
  if (!origin) {
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    origin = `http://127.0.0.1:${server.address().port}`;
  }
  return fetch(origin + pathname);
}

after(() => { if (server) server.close(); });

test('/cari serves the current Meilisearch search interface and remains noindex', async () => {
  const response = await get('/cari?q=base64');
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<meta name="robots" content="noindex,follow">/);
  assert.match(html, /<form[^>]*role="search"/);
  assert.match(html, /<input[^>]*type="search"[^>]*name="q"/);
  assert.match(html, /\/search\.js/);
  assert.match(html, /id="search-results"/);
});
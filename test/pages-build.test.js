'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { addApiProxy, buildPages, API_PROXY_MARKER } = require('../scripts/build-pages');

test('static Pages build routes app API calls to the canonical server', () => {
  const html = '<html><head><title>Tukuk</title></head><body></body></html>';
  const result = addApiProxy(html);

  assert.match(result, new RegExp(`<script id="${API_PROXY_MARKER}">`));
  assert.match(result, /hostname = 'tukuk\.org'/);
  assert.match(result, /search\|suggest\|ask\|answer/);
  assert.equal(addApiProxy(result), result, 'rebuilding must not inject the proxy twice');
  assert.throws(() => addApiProxy('<html><body>missing head</body></html>'), /closing head tag/);
});

test('Pages build copies only the static source, writes its custom domain, and preserves assets', (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'tukuk-pages-build-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const source = path.join(temp, 'public');
  const output = path.join(temp, 'site');
  fs.mkdirSync(path.join(source, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(source, 'index.html'), '<html><head></head><body>home</body></html>');
  fs.writeFileSync(path.join(source, 'assets', 'site.css'), 'body { color: black; }');
  fs.writeFileSync(path.join(temp, 'server-only.txt'), 'must not be copied');

  buildPages({ sourceDir: source, outputDir: output });

  assert.match(fs.readFileSync(path.join(output, 'index.html'), 'utf8'), new RegExp(API_PROXY_MARKER));
  assert.equal(fs.readFileSync(path.join(output, 'CNAME'), 'utf8'), 'www.tukuk.org\n');
  assert.equal(fs.readFileSync(path.join(output, 'assets', 'site.css'), 'utf8'), 'body { color: black; }');
  assert.equal(fs.existsSync(path.join(output, 'server-only.txt')), false);
});

test('legacy auto-sync hook cannot stage or push server files', () => {
  const script = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'sync-to-pages.sh'), 'utf8');
  assert.doesNotMatch(script, /git\s+(add|commit|push)\b/);
});
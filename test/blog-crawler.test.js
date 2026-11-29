'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

test('scheduled blog crawler is report-only and does not synthesize post text', () => {
  const source = readFileSync(join(__dirname, '..', 'scripts', 'blog_crawler.py'), 'utf8');
  assert.doesNotMatch(source, /generate_additional_content|write back|with open\([^\n]*['"]w/);
  assert.match(source, /read-only|report-only/i);
});
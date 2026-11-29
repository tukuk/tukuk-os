/**
 * semak-tukuk-os.js — Validate all records in the Tukuk-OS data store.
 *
 * Checks:
 *   • Every post has all required fields
 *   • No duplicate post IDs
 *   • Tags are valid (non-empty strings)
 *   • Dates are in ISO format
 *   • Content/excerpt are non-empty
 *   • Summary report at the end
 */

'use strict';

const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, '..', 'data', 'tukuk-os.json');

function isoDateValid(str) {
  const d = new Date(str);
  return !isNaN(d.getTime()) && d.toISOString() === str;
}

function run() {
  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  const store = JSON.parse(raw);

  if (!store.posts || !Array.isArray(store.posts)) {
    console.error('[FATAL] Store has no "posts" array');
    process.exit(1);
  }

  const total = store.posts.length;
  console.log(`[semak] Total posts in store: ${total}\n`);

  let ok = 0;
  let missingField = 0;
  let duplicateId = 0;
  let badTag = 0;
  let badDate = 0;
  let emptyContent = 0;
  let errors = [];

  const seenIds = new Set();

  for (let i = 0; i < total; i++) {
    const post = store.posts[i];
    const lineNum = i + 1;

    // Check required fields
    const required = ['id', 'slug', 'title', 'excerpt', 'author', 'tags', 'createdAt', 'updatedAt'];
    const missing = required.filter(f => !(f in post));
    if (missing.length > 0) {
      missingField++;
      errors.push({ line: lineNum, type: 'missing-field', msg: `Missing: ${missing.join(', ')}`, postId: post.id });
      continue; // skip further checks for this post
    }

    // Check for duplicate ID
    if (seenIds.has(post.id)) {
      duplicateId++;
      errors.push({ line: lineNum, type: 'duplicate-id', msg: `Duplicate ID: ${post.id}`, postId: post.id });
    } else {
      seenIds.add(post.id);
    }

    // Check tags
    if (!Array.isArray(post.tags) || post.tags.some(t => typeof t !== 'string' || t.trim() === '')) {
      badTag++;
      errors.push({ line: lineNum, type: 'bad-tag', msg: `Invalid tags`, postId: post.id });
    }

    // Check dates
    if (!isoDateValid(post.createdAt)) {
      badDate++;
      errors.push({ line: lineNum, type: 'bad-date', msg: `createdAt invalid ISO`, postId: post.id });
    }
    if (!isoDateValid(post.updatedAt)) {
      badDate++;
      errors.push({ line: lineNum, type: 'bad-date', msg: `updatedAt invalid ISO`, postId: post.id });
    }

    // Check content/excerpt non-empty
    if ((post.content && post.content.trim()) || (post.excerpt && post.excerpt.trim())) {
      ok++;
    } else {
      emptyContent++;
      errors.push({ line: lineNum, type: 'empty-content', msg: `Empty content/excerpt`, postId: post.id });
    }
  }

  // Summary
  console.log('========================================');
  console.log('      Tukuk-OS Record Validation Report ');
  console.log('========================================');
  console.log(`Total posts.....: ${total}`);
  console.log(`OK (valid)......: ${ok}`);
  console.log(`Missing fields..: ${missingField}`);
  console.log(`Duplicate IDs...: ${duplicateId}`);
  console.log(`Invalid tags....: ${badTag}`);
  console.log(`Invalid dates...: ${badDate}`);
  console.log(`Empty content...: ${emptyContent}`);
  console.log('');

  if (errors.length > 0) {
    console.log('First 20 errors found:');
    for (let i = 0; i < Math.min(20, errors.length); i++) {
      const e = errors[i];
      console.log(`  Line ${e.line}: [${e.type}] ${e.msg}`);
    }
    if (errors.length > 20) {
      console.log(`  ... and ${errors.length - 20} more errors`);
    }
    process.exit(1);
  } else {
    console.log('All checks PASSED. ✓');
    process.exit(0);
  }
}

run();
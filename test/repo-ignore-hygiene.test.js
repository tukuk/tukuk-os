'use strict';
// Verify that credentials and machine-local state stay out of version control without hiding
// files that are part of the public website.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const GITIGNORE = path.join(ROOT, '.gitignore');

/** Run Git in this repository. */
function git(args) {
  return execFileSync('git', ['-c', `safe.directory=${ROOT}`, ...args],
    { cwd: ROOT, encoding: 'utf8' });
}

/** Ask Git whether a path is ignored. */
function ignored(p) {
  try {
    git(['check-ignore', '-q', p]);
    return true;
  } catch {
    return false;
  }
}

/** Return ignored candidate paths, including paths not present on disk. */
function ignoreHits(paths) {
  try {
    return execFileSync('git',
      ['-c', `safe.directory=${ROOT}`, 'check-ignore', '--no-index', '--stdin'],
      { cwd: ROOT, encoding: 'utf8', input: paths.join('\n') + '\n' })
      .trim().split('\n').filter(Boolean);
  } catch (e) {
    // exit 1 means "nothing matched", the wanted answer; the stdout is still on the error
    if (e.status === 1) return String(e.stdout || '').trim().split('\n').filter(Boolean);
    throw e;
  }
}

test('local credentials, backups, logs, and scratch paths are ignored', () => {
  const paths = [
    '.env', '.env.example', 'env', 'env.example', 'env.bak-local',
    'private.key', 'origin.cert', 'origin.crt', 'serviceAccountKey.json',
    'backups/archive.tar', 'logs/server.log', 'tmp/scratch.txt', 'tmp-check.js',
    '.stfolder/state', '.artifacts/probe.txt', 'artifacts/probe.txt',
    'README_SERVER.md', 'kilo.json', 'cloudflare.config.mjs', 'wrangler.toml',
    'deploy/cloudflared/config.yml',
  ];
  for (const file of paths) assert.ok(ignored(file), `${file} must remain local`);
});

test('no tracked file is hidden by an ignore rule', () => {
  const offenders = git(['ls-files', '-i', '-c', '--exclude-standard'])
    .trim().split('\n').filter(Boolean);
  assert.deepEqual(offenders, [], 'these tracked files are hidden by an ignore rule');
});

test('build output is ignored without eating delivered assets', () => {
  assert.ok(ignored('build/linux/station-break.x86_64'), 'the Godot target dir is scratch');
  assert.ok(!ignored('public/build/icon-192.png'), 'public/build/ is served to real browsers');
  assert.ok(fs.existsSync(path.join(ROOT, 'public', 'build', 'icon-192.png')), 'and is still tracked');
});

test('ignore rules protect server-local files without hiding delivered assets', () => {
  const src = fs.readFileSync(GITIGNORE, 'utf8');
  for (const pattern of ['.env.example', 'env.*', '*.key', '*.cert', 'backups/', 'logs/']) {
    assert.ok(src.split('\n').includes(pattern), `${pattern} must stay in the ignore file`);
  }
  assert.ok(!ignored('public/index.html'), 'the static homepage must remain publishable');
  assert.ok(!ignored('public/build/icon-192.png'), 'delivered web assets must remain publishable');
});

test('new Pages source and tests remain visible to Git', () => {
  const paths = ['scripts/build-pages.js', 'test/pages-build.test.js', 'public/index.html'];
  assert.deepEqual(ignoreHits(paths), [], 'a publishable source file is unexpectedly ignored');
});

test('nested clones cannot be absorbed as gitlinks', () => {
  for (const dir of ['bolt.diy', 'code-server', 'Map-Ai---Version-1', 'tps-demo', 'apps/builder', 'game']) {
    assert.ok(ignored(`${dir}/README.md`), `${dir}/ must stay ignored as a directory rule`);
  }
});

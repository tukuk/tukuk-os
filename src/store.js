/**
 * Local data store — JSON with atomic writes.
 *
 * Used for: search history, runtime settings, event logs, and blog-post projections.
 * Not a full database; for the large volumes, Meilisearch handles those.
 *
 * Write strategy: `touch()` marks the tree dirty and schedules a debounced flush (2 s).
 * The flush writes to `<path>.tmp` and then renames over the target, so a crash mid-write
 * can never leave a truncated JSON file on disk. `close()` runs a synchronous final flush
 * on process exit (SIGINT / SIGTERM handled from index.js) so nothing is lost on restart.
 *
 * Cold-start side effects (see `load()`):
 *   - If `posts` is empty we hydrate from bundled article modules under `src/articles/`.
 *   - We then idempotently sync `content/blog/*.md` into `posts` (see `syncPostsFromContent`),
 *     which is why blog links work on a fresh server without a manual import step.
 */
const fs = require('fs');
const path = require('path');
const config = require('./config');

const MAX_HISTORY = 500;
const MAX_EVENTS = 200;

const defaults = {
  version: 1,
  createdAt: new Date().toISOString(),
  settings: {},
  history: [],
  events: [],
  stats: { searches: 0, asks: 0, crawls: 0, offlineQueries: 0 },
  posts: []
};

let data = null;
let writeTimer = null;
let dirty = false;

/** Ensures the directory that will hold the JSON store exists (idempotent, sync). */
function ensureDir() {
  fs.mkdirSync(path.dirname(config.store.path), { recursive: true });
}

/**
 * Load (or lazily re-load) the store from disk.
 * On first call this also seeds `posts` from bundled articles if none are present yet,
 * then runs the one-shot blog-content sync. Every other call is a cheap in-memory hit.
 * @returns {object} the live store document (mutate through the exported helpers only)
 */
function load() {
  if (data) return data;
  try {
    const raw = fs.readFileSync(config.store.path, 'utf8');
    data = { ...defaults, ...JSON.parse(raw) };
  } catch {
    data = { ...defaults };
  }
  if (!Array.isArray(data.posts)) data.posts = [];

  // Idempotent sync of content/blog/*.md into the store. Runs on every boot so
  // both brand-new files AND edits to existing posts are picked up (previously
  // only an empty store triggered a full sync; an existing store only added new
  // files and silently kept stale content for edited posts).
  try {
    syncPostsFromContent();
  } catch (err) {
    console.error('Error syncing markdown files:', err);
  }
  return data;
}

// Sync content/blog/*.md files into the store (idempotent; updates match by slug).
// This used to run only manually via scripts/import-posts.js — which is why blog
// links 404'd on a fresh server. Now it runs automatically on every cold start.
const CONTENT_DIR = path.join(__dirname, '..', 'content', 'blog');
let lastSyncedDir = null;

function syncPostsFromContent(dir = CONTENT_DIR) {
  if (lastSyncedDir === dir) return; // once per process
  lastSyncedDir = dir;
  let files;
  try {
    files = fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort();
  } catch {
    // Fallback try absolute or relative check
    try {
      files = fs.readdirSync(path.join(__dirname, 'content', 'blog')).filter((f) => f.endsWith('.md')).sort();
    } catch {
      return; // no content folder — leave the store as it is
    }
  }
  let changed = false;
  const postsBySlug = new Map((data.posts || []).map((p) => [p.slug, p]));
  for (const file of files) {
    let raw;
    try { raw = fs.readFileSync(path.join(dir, file), 'utf8'); } catch { continue; }
    const lines = raw.split(/\r?\n/);
    const header = {};
    let i = 0;
    for (; i < lines.length; i += 1) {
      const match = lines[i].match(/^(SLUG|TITLE|EXCERPT|TAGS):\s*(.*)$/);
      if (!match) break;
      header[match[1]] = match[2].trim();
    }
    const body = lines.slice(i).join('\n').replace(/^\s*\n/, '').trimEnd();
    if (body.split(/\s+/).filter(Boolean).length < 50) continue; // below minimum word count
    const slug = header.SLUG || file.replace(/\.md$/, '');
    const title = header.TITLE || slug;
    const excerpt = header.EXCERPT || body.slice(0, 200);
    const tags = (header.TAGS || '').split(',').map((t) => t.trim()).filter(Boolean);
    const content = body + '\n';
    const existing = postsBySlug.get(slug);
    if (existing) {
      const rawNorm = raw.trimEnd() + '\n';
      if (existing.content !== content && existing.content !== rawNorm) {
        Object.assign(existing, { title, excerpt, tags, content, updatedAt: new Date().toISOString() });
        changed = true;
      }
    } else {
      const newPost = {
        id: (Date.now() + Math.random()).toString(36),
        slug, title, content, excerpt,
        author: 'Fevian Donald', tags,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      data.posts.unshift(newPost);
      postsBySlug.set(slug, newPost);
      contentNewSlugs.push(slug); // boot-time IndexNow ping (see server.js)
      changed = true;
    }
  }
  if (changed) touch();
}

// Slugs discovered by syncPostsFromContent during this process — drained once
// by the server after boot so brand-new content/blog posts get submitted too
// (previously only the admin publish route notified IndexNow).
const contentNewSlugs = [];
function takeContentNewSlugs() { return contentNewSlugs.splice(0, contentNewSlugs.length); }

/** Synchronously write the current dirty tree to disk via a tmp+rename pair. */
function flush() {
  if (!data || !dirty) return;
  ensureDir();
  const temporary = `${config.store.path}.tmp`;
  try {
    fs.writeFileSync(temporary, JSON.stringify(data, null, 2));
    fs.renameSync(temporary, config.store.path);
    dirty = false;
  } catch (error) {
    console.error('[store] write failed:', error.message);
  }
}

/** Mark the store dirty and schedule a debounced flush (2 s) — safe to call from any handler. */
function touch() {
  dirty = true;
  if (writeTimer) return;
  writeTimer = setTimeout(() => {
    writeTimer = null;
    flush();
  }, 2000);
  writeTimer.unref?.();
}

/**
 * Log a completed /search hit: increments counters, prepends to history, drops the tail.
 * @param {string} query @param {{total?: number, tookMs?: number, offline?: boolean}} meta
 */
function recordSearch(query, { total, tookMs, offline = false }) {
  const store = load();
  store.stats.searches += 1;
  if (offline) store.stats.offlineQueries += 1;
  store.history.unshift({
    at: new Date().toISOString(),
    kind: 'search',
    query: String(query).slice(0, 200),
    total: total ?? 0,
    tookMs: tookMs ?? 0,
    offline
  });
  store.history = store.history.slice(0, MAX_HISTORY);
  touch();
  return store.history[0];
}

/**
 * Log a completed /ask hit. Same shape as recordSearch but carries the brain `mode` and
 * `sources` count so we can trace which tier answered.
 * @param {string} question @param {{mode?: string, tookMs?: number, sources?: number, offline?: boolean}} meta
 */
function recordAsk(question, { mode, tookMs, sources = 0, offline = false }) {
  const store = load();
  store.stats.asks += 1;
  if (offline) store.stats.offlineQueries += 1;
  store.history.unshift({
    at: new Date().toISOString(),
    kind: 'ask',
    query: String(question).slice(0, 200),
    mode,
    sources,
    tookMs: tookMs ?? 0,
    offline
  });
  store.history = store.history.slice(0, MAX_HISTORY);
  touch();
  return store.history[0];
}

/** Append a one-line crawl event (used by the crawler + /dev panel). */
function recordCrawl(url, status) {
  const store = load();
  store.stats.crawls += 1;
  store.events.unshift({ at: new Date().toISOString(), kind: 'crawl', url, status });
  store.events = store.events.slice(0, MAX_EVENTS);
  touch();
}

/**
 * Push a general event into the log (level is 'info' | 'warn' | 'error').
 * Note: the shadowed `data` parameter is intentional — the module-scope `data` tree is
 * only reachable via `load()`, so this local name never collides with anything read here.
 */
function event(level, message, data = {}) {
  const store = load();
  store.events.unshift({ at: new Date().toISOString(), level, message, data });
  store.events = store.events.slice(0, MAX_EVENTS);
  touch();
}

/** Return the last N history entries (searches + asks interleaved). */
function history(limit = 25) {
  return load().history.slice(0, limit);
}

/**
 * Most-frequent historical search queries, used by the "popular" widget.
 * Asks are excluded because they are usually long natural-language questions and would
 * dominate the ranking. Minimum length filter drops single-letter noise.
 */
function popularQueries(limit = 10) {
  const counts = new Map();
  for (const entry of load().history) {
    if (entry.kind !== 'search') continue;
    const key = entry.query.toLowerCase().trim();
    if (key.length < 2) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([query, count]) => ({ query, count }));
}

/** Snapshot of cumulative counters + array sizes for the /dev panel. */
function stats() {
  return { ...load().stats, stored: load().history.length, events: load().events.length };
}

/** Read a runtime setting (returns `fallbackValue` when unset). */
function getSetting(key, fallback = null) {
  const store = load();
  return store.settings[key] ?? fallback;
}

/** Write a runtime setting and schedule a flush. Returns the stored value for chaining. */
function setSetting(key, value) {
  load().settings[key] = value;
  touch();
  return value;
}

/** Create a blog post (auto-generates id + slug if not provided). */
function createPost(post) {
  const store = load();
  const minWordCount = config.minWordCount || 10000;
  
  // Validate word count if content is provided
  if (post.content) {
    const wordCount = post.content.split(/\s+/).filter(Boolean).length;
    if (wordCount < minWordCount) {
      throw new Error(`Post content must have at least ${minWordCount} words. Current word count: ${wordCount}`);
    }
  }
  
  const newPost = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
    slug: post.slug || post.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60),
    title: post.title,
    content: post.content,
    excerpt: post.excerpt || post.content.slice(0, 200),
    author: post.author || 'Fevian Donald',
    tags: post.tags || [],
    status: post.status === 'draft' ? 'draft' : 'published',
    publishAt: post.publishAt ? new Date(post.publishAt).toISOString() : null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  store.posts.unshift(newPost);
  touch();
  return newPost;
}

/** Patch fields on an existing post by id; returns null when the id is unknown. */
function updatePost(id, updates) {
  const store = load();
  const post = store.posts.find(p => p.id === id);
  if (!post) return null;
  Object.assign(post, updates, { updatedAt: new Date().toISOString() });
  touch();
  return post;
}

/** Delete a post by id. Returns true if something was removed, false otherwise. */
function deletePost(id) {
  const store = load();
  const idx = store.posts.findIndex(p => p.id === id);
  if (idx === -1) return false;
  store.posts.splice(idx, 1);
  touch();
  return true;
}

/** A post is publicly visible once it is not a draft and its scheduled time (if any) has passed. */
function isPublic(post) {
  if (!post) return false;
  if (post.status === 'draft') return false;
  if (post.publishAt && new Date(post.publishAt) > new Date()) return false;
  return true;
}

/** Raw slug/id lookup that ignores draft & schedule state — for admin collision checks & edits. */
function getPostBySlugAny(slug) {
  const decoded = decodeURIComponent(slug || '').trim().toLowerCase();
  return load().posts.find(p => p.slug.toLowerCase() === decoded || encodeURIComponent(p.slug).toLowerCase() === decoded || p.id === slug) || null;
}

/**
 * Public slug lookup: returns null for a draft or a not-yet-due scheduled post, so every
 * page that resolves a post by URL (/blog/:slug, /wiki/:slug, the learn track) 404s it
 * without each route re-checking visibility. Use getPostBySlugAny for admin paths.
 */
function getPostBySlug(slug) {
  const post = getPostBySlugAny(slug);
  return post && isPublic(post) ? post : null;
}

/** Look up a post by its internal id (raw — admin editing must reach drafts). */
function getPostById(id) {
  return load().posts.find(p => p.id === id) || null;
}

/** Public posts only, newest first — the default for every reader-facing page and the search index. */
function getAllPosts(limit = 20) {
  return load().posts.filter(isPublic).slice(0, limit);
}

/** Every post including drafts & scheduled ones — for the admin manager only. */
function getAllPostsAll(limit = 100) {
  return load().posts.slice(0, limit);
}

/** Reset the whole store to defaults and flush immediately (used by tests / admin wipe). */
function clear() {
  data = { ...defaults, createdAt: new Date().toISOString() };
  dirty = true;
  flush();
}

/** Final flush on process exit — cancels the pending debounce and writes synchronously. */
function close() {
  if (writeTimer) {
    clearTimeout(writeTimer);
    writeTimer = null;
  }
  flush();
}

process.on('exit', close);

// ── Live content watcher ──────────────────────────────────────────────
// Auto-reload content/blog/*.md on disk changes so edits to an existing post
// surface without a server restart. Debounced (1 s) to ignore multi-event
// saves from editors that write tmp+rename. Closes on process exit.
let contentWatchDebounce = null;
let contentWatcher = null;
function startContentWatcher() {
  if (contentWatcher) return;
  try {
    contentWatcher = fs.watch(CONTENT_DIR, { persistent: false }, (eventType, filename) => {
      if (!filename || !filename.endsWith('.md')) return;
      if (contentWatchDebounce) clearTimeout(contentWatchDebounce);
      contentWatchDebounce = setTimeout(() => {
        contentWatchDebounce = null;
        lastSyncedDir = null; // allow re-sync within same process
        syncPostsFromContent();
        console.log(`[store] content/blog/${filename} changed (${eventType}) — store re-synced`);
      }, 1000);
    });
    contentWatcher.unref?.(); // don't keep the process alive
  } catch (err) {
    console.warn('[store] content watcher unavailable:', err.message);
  }
}
process.on('exit', () => {
  if (contentWatcher) { contentWatcher.close(); contentWatcher = null; }
});

// Start watching once the store module is loaded (boot time).
startContentWatcher();

module.exports = {
  load, flush, close, recordSearch, recordAsk, recordCrawl, event,
  history, popularQueries, stats, getSetting, setSetting, clear,
  createPost, updatePost, deletePost, getPostBySlug, getPostBySlugAny, getPostById,
  getAllPosts, getAllPostsAll, isPublic,
  takeContentNewSlugs
};

// Automatically backup and organize T Chat assets to /tchat folder on boot
try {
  require('./scripts/backup-tchat-folder');
  require('./scripts/organize-tchat');
} catch { /* ignore */ }
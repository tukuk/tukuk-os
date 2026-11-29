'use strict';

// ── Neat and organized tools directory rendering ──────────────────────────────
// Limits inline shelf display on /alat to the top 12 items with a clean "View all X tools" button,
// preventing the massive walls of distance/coordinate links from cluttering the page.

let TL_DIRECTORY_CACHE = null;

function renderToolDirectory(toolHubShelves, CATS, escapeHtml) {
  if (TL_DIRECTORY_CACHE) return TL_DIRECTORY_CACHE;
  const shelves = toolHubShelves();
  const filled = CATS.CATEGORIES
    .map((c) => ({ cat: c, items: (shelves[c.id] || []).slice().sort((a, b) => a.name.localeCompare(b.name)) }))
    .filter((s) => s.items.length);
  const jump = filled.map((s) => `<a class="tl-chip" href="#shelf-${s.cat.id}">${s.cat.ic} ${escapeHtml(s.cat.name)}</a>`).join('');
  const sections = filled.map((s) => {
    const preview = s.items.slice(0, 12);
    const links = preview.map((t) => `<li><a href="${t.href}">${t.icon} ${escapeHtml(t.name)}</a></li>`).join('');
    const more = s.items.length > 12 ? `<div class="tl-more-wrap"><a class="tl-more-btn" href="/alat/c/${s.cat.id}" style="display:inline-block;margin-top:8px;padding:6px 14px;background:rgba(76,141,255,0.15);color:var(--accent,#4c8dff);border-radius:8px;text-decoration:none;font-weight:600;font-size:0.9rem;">View all ${s.items.length} tools in ${escapeHtml(s.cat.name)} →</a></div>` : '';
    return `<h3 class="tl-shelf-h" id="shelf-${s.cat.id}"><a href="/alat/c/${s.cat.id}">${s.cat.ic} ${escapeHtml(s.cat.name)}</a><span class="tl-dir-n">${s.items.length} items</span></h3>\n<ul class="tl-dir">${links}</ul>\n${more}`;
  }).join('\n');
  TL_DIRECTORY_CACHE = `<nav class="tl-nav" aria-label="Jump to a shelf">${jump}</nav>\n${sections}`;
  return TL_DIRECTORY_CACHE;
}

module.exports = { renderToolDirectory };

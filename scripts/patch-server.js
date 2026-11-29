const fs = require('fs');
const file = 'src/server.js';
let content = fs.readFileSync(file, 'utf8');

// 1. Clean up alatHubPage
const oldAlatHtml = `<h2 class="section-title">Every tool, listed</h2>
  <p class="meta" id="tg-count">\${total} tools on \${CATS.CATEGORIES.length} shelves · all of them listed below, grouped by shelf and in alphabetical order within each group · or <a href="/alat/all">search the complete list</a></p>
  \${toolDirectoryHtml()}
  <h2 class="section-title">Browse by shelf</h2>`;

const newAlatHtml = `<h2 class="section-title">Melayari dengan rak</h2>`;

if (content.includes(oldAlatHtml)) {
  content = content.replace(oldAlatHtml, newAlatHtml);
  console.log('Successfully patched alatHubPage');
} else {
  console.log('alatHubPage target not found');
}

// 2. Add T Chat to SITE_NAV
const oldExplorePlay = `{ title: 'Explore &amp; play', links: [
    { href: '/alat', label: 'Everyday Tools', short: 'Tools', key: 'alat', top: true },`;

const newExplorePlay = `{ title: 'Explore &amp; play', links: [
    { href: '/alat', label: 'Everyday Tools', short: 'Tools', key: 'alat', top: true },
    { href: 'https://tchat.tukuk.org', label: 'T Chat Messenger', short: 'T Chat', key: 'tchat', top: true, ext: true },`;

if (content.includes(oldExplorePlay)) {
  content = content.replace(oldExplorePlay, newExplorePlay);
  console.log('Successfully added T Chat to SITE_NAV');
} else {
  console.log('SITE_NAV target not found');
}

// 3. Fix article feed grid to 3 columns (repeat(3,1fr))
content = content.replace('.feed { display:grid; grid-template-columns:repeat(2,1fr); gap:16px; }', '.feed { display:grid; grid-template-columns:repeat(3,1fr); gap:16px; }\n  @media (max-width:1024px){ .feed { grid-template-columns:repeat(2,1fr); } }');

fs.writeFileSync(file, content, 'utf8');
console.log('Server.js patched successfully!');

const fs = require('fs');
const file = 'src/server.js';
let content = fs.readFileSync(file, 'utf8');

const oldFunc = `function renderBlogListPage(req, asHome) {
  const posts = store.getAllPosts(100);`;

const newFunc = `function renderBlogListPage(req, asHome) {
  const allPosts = store.getAllPosts(2000);
  const page = Math.max(1, parseInt(req.query.page || '1', 10));
  const pageSize = asHome ? 12 : 15;
  const totalPages = Math.max(1, Math.ceil(allPosts.length / pageSize));
  const curPage = Math.min(page, totalPages);
  const posts = asHome ? allPosts.slice(0, 12) : allPosts.slice((curPage - 1) * pageSize, curPage * pageSize);`;

if (content.includes(oldFunc)) {
  content = content.replace(oldFunc, newFunc);
  console.log('Successfully added pagination variables to renderBlogListPage');
} else {
  console.log('renderBlogListPage target not found');
}

const oldHtmlEnd = `  html += \`\${asHome ? '</div>' : ''}
  \${adUnitGuarded(config.adsense.slotBottom, 'bottom')}\${msAdUnit('bottom')}
  </main>`;

const newHtmlEnd = `  html += \`\${asHome ? '</div>' : ''}
  \${!asHome && totalPages > 1 ? \`<nav class="tl-nav tl-pages" style="display:flex;justify-content:center;gap:12px;margin:30px 0;">
    \${curPage > 1 ? \`<a class="tl-chip" href="/blog?page=\${curPage - 1}">&larr; Sebelumnya (Previous)</a>\` : \`<span class="tl-chip" style="opacity:0.4;cursor:not-allowed;">&larr; Sebelumnya</span>\`}
    <span class="tl-chip tl-on">Halaman \${curPage} dari \${totalPages}</span>
    \${curPage < totalPages ? \`<a class="tl-chip" href="/blog?page=\${curPage + 1}">Selanjutnya (Next) &rarr;</a>\` : \`<span class="tl-chip" style="opacity:0.4;cursor:not-allowed;">Selanjutnya &rarr;</span>\`}
  </nav>\` : ''}
  \${adUnitGuarded(config.adsense.slotBottom, 'bottom')}\${msAdUnit('bottom')}
  </main>`;

if (content.includes(oldHtmlEnd)) {
  content = content.replace(oldHtmlEnd, newHtmlEnd);
  console.log('Successfully added pagination buttons to blog list');
} else {
  console.log('Blog list HTML end target not found');
}

fs.writeFileSync(file, content, 'utf8');
console.log('Blog pagination patch applied successfully!');

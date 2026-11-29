'use strict';
const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, '..', 'tukuk-os-raw-data', 'content', 'blog');
const destDir = path.join(__dirname, '..', 'content', 'blog');

try {
  fs.mkdirSync(destDir, { recursive: true });
  if (fs.existsSync(srcDir)) {
    const files = fs.readdirSync(srcDir).filter(f => f.endsWith('.md'));
    let count = 0;
    for (const f of files) {
      const src = path.join(srcDir, f);
      const dest = path.join(destDir, f);
      if (!fs.existsSync(dest)) {
        fs.copyFileSync(src, dest);
        count++;
      }
    }
    console.log(`[copy-raw-blog] Copied ${count} historical blog posts from tukuk-os-raw-data into content/blog`);
  }
} catch (err) {
  console.error('[copy-raw-blog] Error:', err.message);
}

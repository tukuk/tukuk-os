const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'content', 'blog');

if (!fs.existsSync(dir)) {
  console.log('Blog dir not found:', dir);
  process.exit(0);
}

const files = fs.readdirSync(dir).filter(f => f.endsWith('.md'));
let updated = 0;

for (const file of files) {
  const filePath = path.join(dir, file);
  let content = fs.readFileSync(filePath, 'utf8');

  // Extract TITLE and SLUG
  const titleMatch = content.match(/^TITLE:\s*(.*)$/m);
  const slugMatch = content.match(/^SLUG:\s*(.*)$/m);

  if (!titleMatch) continue;

  let oldTitle = titleMatch[1];
  // Remove patterns like "#1040:", "#75000:", etc.
  let newTitle = oldTitle.replace(/#\d+\s*:\s*/g, '').replace(/#\d+/g, '').trim();

  if (oldTitle === newTitle && !file.includes('ensiklopedia')) continue;

  // Clean slug as well
  let oldSlug = slugMatch ? slugMatch[1] : file.replace('.md', '');
  let newSlug = newSlug = oldSlug.replace(/-\d+-/g, '-').replace(/ensiklopedia-analisis-\d+-/, 'ensiklopedia-');

  content = content.replace(`TITLE: ${oldTitle}`, `TITLE: ${newTitle}`);
  if (slugMatch) {
    content = content.replace(`SLUG: ${oldSlug}`, `SLUG: ${newSlug}`);
  }

  const newFilePath = path.join(dir, `${newSlug}.md`);
  fs.writeFileSync(newFilePath, content, 'utf8');
  if (filePath !== newFilePath) {
    fs.unlinkSync(filePath);
  }
  updated++;
}

console.log(`Successfully cleaned ${updated} blog post titles and slugs.`);

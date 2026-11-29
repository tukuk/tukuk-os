const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'content', 'blog');

if (!fs.existsSync(dir)) {
  console.log('Blog dir not found:', dir);
  process.exit(0);
}

const files = fs.readdirSync(dir).filter(f => f.endsWith('.md'));
let deleted = 0;

for (const file of files) {
  const filePath = path.join(dir, file);
  const content = fs.readFileSync(filePath, 'utf8');

  // Check if it's an auto-generated stub (ensiklopedia, wiki-komprehensif, or contains # numbers in title/slug)
  const isStub = file.includes('ensiklopedia') || file.includes('wiki-komprehensif') || /#\d+/.test(content);

  if (isStub) {
    fs.unlinkSync(filePath);
    deleted++;
  }
}

console.log(`Successfully deleted ${deleted} auto-generated wiki/ensiklopedia stub files.`);

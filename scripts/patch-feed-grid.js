const fs = require('fs');
const file = 'src/server.js';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
  '.feed { display:grid; grid-template-columns:repeat(2,1fr); gap:16px; }',
  '.feed { display:grid; grid-template-columns:repeat(3,1fr); gap:16px; }\n  @media (max-width:1100px){ .feed { grid-template-columns:repeat(2,1fr); } }'
);

fs.writeFileSync(file, content, 'utf8');
console.log('Feed grid patched to 3 columns successfully!');

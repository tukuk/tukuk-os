'use strict';
const cp = require('child_process');
const path = require('path');

const testFile = path.join(__dirname, '..', 'test', 'chat.test.js');
const child = cp.spawn(process.execPath, ['--test', testFile], { stdio: 'inherit' });

child.on('exit', (code) => {
  console.log(`[chat-tests] Process exited with code ${code}`);
  process.exit(code);
});

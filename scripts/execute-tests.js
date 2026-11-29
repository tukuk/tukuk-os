'use strict';
const path = require('path');
const { run } = require('node:test');
const { spec } = require('node:test/reporters');

const testFile = path.join(__dirname, '..', 'test', 'chat.test.js');

async function runTests() {
  console.log('[execute-tests] Starting T Chat test suite programmatically...');
  try {
    const stream = run({ files: [testFile], concurrency: false });
    stream.pipe(spec()).pipe(process.stdout);

    stream.on('test:fail', (data) => {
      console.error('[FAIL]', data);
    });

    stream.on('end', () => {
      console.log('[execute-tests] Test suite run finished.');
    });
  } catch (err) {
    console.error('[execute-tests] Error running tests:', err.message);
  }
}

runTests();

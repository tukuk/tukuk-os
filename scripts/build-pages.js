'use strict';

const fs = require('node:fs');
const path = require('node:path');

const API_PROXY_MARKER = 'tukuk-pages-api-origin';
const API_PROXY_SCRIPT = `<script id="${API_PROXY_MARKER}">
(function () {
  var hostname = window.location.hostname;
  if (hostname !== 'www.tukuk.org' && !hostname.endsWith('.github.io')) return;
  var nativeFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var isRequest = typeof Request !== 'undefined' && input instanceof Request;
    var rawUrl = isRequest ? input.url : String(input);
    var url;
    try { url = new URL(rawUrl, window.location.href); }
    catch (_) { return nativeFetch(input, init); }
    if (url.origin !== window.location.origin
        || !/^\\/(search|suggest|ask|answer|trending|websearch|radio|api)(\\/|$)/.test(url.pathname)) {
      return nativeFetch(input, init);
    }
    url.protocol = 'https:';
    url.hostname = 'tukuk.org';
    url.port = '';
    return nativeFetch(isRequest ? new Request(url.href, input) : url.href, init);
  };
})();
</script>`;

function addApiProxy(html) {
  if (html.includes(API_PROXY_MARKER)) return html;
  if (!/<\/head\s*>/i.test(html)) throw new Error('Static homepage is missing its closing head tag');
  return html.replace(/<\/head\s*>/i, `${API_PROXY_SCRIPT}\n</head>`);
}

function buildPages({ sourceDir, outputDir } = {}) {
  const root = path.resolve(__dirname, '..');
  const source = sourceDir || path.join(root, 'public');
  const output = outputDir || path.join(root, 'dist', 'pages');
  const indexPath = path.join(source, 'index.html');
  if (!fs.existsSync(indexPath)) throw new Error(`Static homepage not found: ${indexPath}`);

  fs.mkdirSync(output, { recursive: true });
  fs.cpSync(source, output, { recursive: true, force: true });
  const outputIndex = path.join(output, 'index.html');
  fs.writeFileSync(outputIndex, addApiProxy(fs.readFileSync(indexPath, 'utf8')));
  fs.writeFileSync(path.join(output, 'CNAME'), 'www.tukuk.org\n');
  return output;
}

if (require.main === module) {
  try {
    const output = buildPages();
    process.stdout.write(`GitHub Pages site built at ${output}\n`);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}

module.exports = { addApiProxy, buildPages, API_PROXY_MARKER };
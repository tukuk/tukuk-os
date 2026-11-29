'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const tchatDir = path.join(ROOT, 'tchat');

const mappings = [
  { src: 'src/chat.js', dest: 'backend/chat.js' },
  { src: 'public/apps/chat.html', dest: 'frontend/chat.html' },
  { src: 'public/manifest-chat.json', dest: 'frontend/manifest-chat.json' },
  { src: 'test/chat.test.js', dest: 'tests/chat.test.js' },
  { src: 'scripts/backup-chat.sh', dest: 'scripts/backup-chat.sh' },
  { src: 'scripts/generate-chat-icons.js', dest: 'scripts/generate-chat-icons.js' },
  { src: 'deploy/coturn/turnserver.conf', dest: 'deploy/turnserver.conf' },
  { src: 'deploy/chat-backup.service', dest: 'deploy/chat-backup.service' },
  { src: 'deploy/chat-backup.timer', dest: 'deploy/chat-backup.timer' }
];

try {
  fs.mkdirSync(tchatDir, { recursive: true });

  for (const m of mappings) {
    const s = path.join(ROOT, m.src);
    const d = path.join(tchatDir, m.dest);
    if (fs.existsSync(s)) {
      fs.mkdirSync(path.dirname(d), { recursive: true });
      fs.copyFileSync(s, d);
      console.log(`[organize-tchat] Copied ${m.src} -> tchat/${m.dest}`);
    }
  }

  const androidSrc = path.join(ROOT, 'apk', 'app', 'src', 'org', 'tukuk', 'chat');
  const androidDest = path.join(tchatDir, 'android');
  if (fs.existsSync(androidSrc)) {
    fs.mkdirSync(androidDest, { recursive: true });
    const cpRec = (src, dest) => {
      const stats = fs.statSync(src);
      if (stats.isDirectory()) {
        fs.mkdirSync(dest, { recursive: true });
        for (const child of fs.readdirSync(src)) {
          cpRec(path.join(src, child), path.join(dest, child));
        }
      } else {
        fs.copyFileSync(src, dest);
      }
    };
    cpRec(androidSrc, androidDest);
    console.log('[organize-tchat] Copied Android wrapper source to tchat/android');
  }

  const readmeContent = `# T Chat — Centralized Workspace
This folder contains all backend services, frontend PWA interface, Android companion app wrapper, test suites, and deployment configurations for T Chat (tchat.tukuk.org).

- backend/chat.js: Main Express/WebSocket backend & event stream.
- frontend/chat.html: PWA Single Page Application UI.
- android/: Native Android WebView wrapper source.
- scripts/: Backup & asset generation scripts.
- deploy/: Systemd services and TURN relay configuration.
- tests/: Comprehensive unit test suites.
`;
  fs.writeFileSync(path.join(tchatDir, 'README.md'), readmeContent, 'utf8');
  console.log('[organize-tchat] Created tchat/README.md successfully.');
} catch (err) {
  console.error('[organize-tchat] Error:', err.message);
}

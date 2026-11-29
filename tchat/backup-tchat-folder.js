'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const targetDir = path.join(ROOT, 'tchat');

const filesToBackup = [
  'src/chat.js',
  'public/apps/chat.html',
  'public/manifest-chat.json',
  'test/chat.test.js',
  'scripts/backup-chat.sh',
  'deploy/coturn/turnserver.conf',
  'deploy/chat-backup.service',
  'deploy/chat-backup.timer'
];

try {
  fs.mkdirSync(targetDir, { recursive: true });

  for (const relPath of filesToBackup) {
    const src = path.join(ROOT, relPath);
    if (fs.existsSync(src)) {
      const dest = path.join(targetDir, path.basename(relPath));
      fs.copyFileSync(src, dest);
      console.log(`[tchat-backup] Safely copied ${relPath} -> tchat/${path.basename(relPath)}`);
    }
  }

  const apkSrc = path.join(ROOT, 'apk', 'app', 'src', 'org', 'tukuk', 'chat');
  if (fs.existsSync(apkSrc)) {
    const apkDest = path.join(targetDir, 'android-chat');
    fs.mkdirSync(apkDest, { recursive: true });
    const cpRecursive = (s, d) => {
      const stats = fs.statSync(s);
      if (stats.isDirectory()) {
        fs.mkdirSync(d, { recursive: true });
        for (const child of fs.readdirSync(s)) {
          cpRecursive(path.join(s, child), path.join(d, child));
        }
      } else {
        fs.copyFileSync(s, d);
      }
    };
    cpRecursive(apkSrc, apkDest);
    console.log('[tchat-backup] Safely copied Android T Chat wrapper files to tchat/android-chat');
  }

  console.log('[tchat-backup] All T Chat and WebRTC files have been successfully backed up to the /tchat folder.');
} catch (err) {
  console.error('[tchat-backup] Error during backup:', err.message);
}

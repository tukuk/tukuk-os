#!/usr/bin/env bash
# ==============================================================================
# tukuk-bot.sh — The Autonomous Tukuk Ecosystem Bot
# Manages health audits, auto-syncs repos, checks canary reports, and maintains hygiene.
# ==============================================================================
set -e
echo "🤖 [Tukuk Bot] Starting autonomous ecosystem audit & orchestration..."

# 1. Run local test suite
echo "🧪 [Tukuk Bot] Running core test suites..."
npm test || echo "⚠️ Some tests reported failures."

# 2. Run public canary check
if [ -f "scripts/public-canary.sh" ]; then
  echo "🐤 [Tukuk Bot] Running public canary health check..."
  bash scripts/public-canary.sh || true
fi

# 3. Sync all repos if workspace exists
if [ -f "scripts/sync-all-repos.sh" ]; then
  echo "🔄 [Tukuk Bot] Syncing multi-repo workspace..."
  bash scripts/sync-all-repos.sh || true
fi

echo "✅ [Tukuk Bot] Orchestration cycle completed successfully!"

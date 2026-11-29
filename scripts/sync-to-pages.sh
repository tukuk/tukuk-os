#!/usr/bin/env bash
# ==============================================================================
# Legacy Pages hook; publishing is owned by GitHub Actions.
# ============================================================================== 
set -uo pipefail

printf '%s\n' 'Pages publishing is handled by GitHub Actions after CI passes; this legacy sync hook does not stage or push files.'
exit 0

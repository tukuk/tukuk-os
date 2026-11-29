#!/usr/bin/env bash
# ==============================================================================
# ensure-node.sh — Self-contained portable Node.js runtime installer.
# Downloads and sets up an isolated Node.js binary in bin/node/ so Tukuk-OS
# runs independently of system Node versions.
# ==============================================================================
set -e

NODE_VERSION="v20.11.0"
ARCH="linux-x64"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BIN_DIR="$SCRIPT_DIR/../bin/node"

if [ -x "$BIN_DIR/bin/node" ]; then
  echo "[ensure-node] Portable Node.js ($NODE_VERSION) is already present."
  exit 0
fi

echo "[ensure-node] Downloading standalone Node.js $NODE_VERSION ($ARCH)..."
mkdir -p "$BIN_DIR"
TARBALL="node-$NODE_VERSION-$ARCH.tar.xz"
URL="https://nodejs.org/dist/$NODE_VERSION/$TARBALL"

if command -v curl &> /dev/null; then
  curl -sL "$URL" -o "/tmp/$TARBALL"
elif command -v wget &> /dev/null; then
  wget -q "$URL" -O "/tmp/$TARBALL"
else
  echo "[ensure-node] Error: neither curl nor wget found." >&2
  exit 1
fi

tar -xf "/tmp/$TARBALL" -C "$BIN_DIR" --strip-components=1
rm -f "/tmp/$TARBALL"

echo "[ensure-node] Portable Node.js installed successfully at $BIN_DIR/bin/node"

#!/usr/bin/env sh
# Rebuild public/ from news-src/data. Run from anywhere.
set -e
cd "$(dirname "$0")/.."
node news-src/build.js

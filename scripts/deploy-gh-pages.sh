#!/usr/bin/env bash
# Interim deploy: publish dist/ to the gh-pages branch of origin (no workflow scope needed).
set -euo pipefail
cd "$(dirname "$0")/../dist"
touch .nojekyll
rm -rf .git
git init -q -b gh-pages
git add -A
git commit -qm "deploy: $(git -C .. rev-parse --short HEAD)"
git push -f "$(git -C .. remote get-url origin)" gh-pages
rm -rf .git

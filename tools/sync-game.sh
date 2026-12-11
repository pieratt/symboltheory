#!/bin/sh
# Scalewars is built outside this repo, from the sketch library, by
# "claude test/_sketch-grid-kit/bin/kyd_build.py". This brings what it built in here, as the page at
# /scalewars. The page is served at an address without a trailing slash, so the two
# places it asks for its own files are made absolute on the way.
#
#   sh tools/sync-game.sh
set -e
here="$(cd "$(dirname "$0")/.." && pwd)"
from="${1:-$here/../claude test/scalewars}"
to="$here/public/scalewars"
mkdir -p "$to"
rsync -a --delete "$from/packs/" "$to/packs/"
cp "$from/darlings.js" "$to/darlings.js"
# The corner is the site's own: its sheet and its script go to the game, where it is built and where it is served.
for f in corner.css corner-script.js; do cp "$here/site/$f" "$from/$f"; cp "$here/site/$f" "$to/$f"; done
sed -e 's|<script src="darlings.js|<script src="/scalewars/darlings.js|' \
    -e "s|s.src = 'packs/'|s.src = '/scalewars/packs/'|" \
    -e 's|href="corner.css"|href="/scalewars/corner.css"|' \
    -e "s|from './corner-script.js'|from '/scalewars/corner-script.js'|" \
    "$from/index.html" > "$to/index.html"
grep -q '/scalewars/darlings.js' "$to/index.html"
grep -q "/scalewars/packs/" "$to/index.html"
grep -q '/scalewars/corner.css' "$to/index.html"
# The site's menu is off (tools/game-corner.py, MENU), so the page no longer asks for the corner's script.
echo "Scalewars is in $to"

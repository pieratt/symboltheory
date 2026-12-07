#!/bin/sh
# Kill Your Darlings is built outside this repo, from the sketch library, by
# "claude test/_sketch-grid-kit/bin/kyd_build.py". This brings what it built in here, as the page at
# /kill-your-darlings. The page is served at an address without a trailing slash, so the two
# places it asks for its own files are made absolute on the way.
#
#   sh tools/sync-game.sh
set -e
here="$(cd "$(dirname "$0")/.." && pwd)"
from="${1:-$here/../claude test/kill-your-darlings}"
to="$here/public/kill-your-darlings"
mkdir -p "$to"
rsync -a --delete "$from/packs/" "$to/packs/"
cp "$from/darlings.js" "$to/darlings.js"
# The corner is the site's own: its sheet and its script go to the game, where it is built and where it is served.
for f in corner.css corner-script.js; do cp "$here/site/$f" "$from/$f"; cp "$here/site/$f" "$to/$f"; done
sed -e 's|<script src="darlings.js|<script src="/kill-your-darlings/darlings.js|' \
    -e "s|s.src = 'packs/'|s.src = '/kill-your-darlings/packs/'|" \
    -e 's|href="corner.css"|href="/kill-your-darlings/corner.css"|' \
    -e "s|from './corner-script.js'|from '/kill-your-darlings/corner-script.js'|" \
    "$from/index.html" > "$to/index.html"
grep -q '/kill-your-darlings/darlings.js' "$to/index.html"
grep -q "/kill-your-darlings/packs/" "$to/index.html"
grep -q '/kill-your-darlings/corner.css' "$to/index.html"
grep -q "/kill-your-darlings/corner-script.js" "$to/index.html"
echo "Kill Your Darlings is in $to"

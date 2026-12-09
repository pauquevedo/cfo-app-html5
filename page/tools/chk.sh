#!/bin/sh
# Syntax check of the concatenated page script. Run from page/.
cd "$(dirname "$0")/.." && ( echo '{'; for f in $(ls src/*.js | sort); do cat "$f"; echo; done; echo '}' ) > /tmp/page-all.js && node --check /tmp/page-all.js && echo "syntax ok ($(ls src/*.js | wc -l) files, $(wc -c < /tmp/page-all.js) bytes)"

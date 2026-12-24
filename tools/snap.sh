#!/bin/bash
# tools/snap.sh outdir name1,name2 [cols] < spec.json   (dist/g.html)
O=$1; S=$(cat); timeout ${T:-85} node tools/shots.cjs ${P:-dist/g.html} $O "$S" ${W:-960} ${HH:-540} 2>&1 | grep -v '^\[log\]' | cut -c1-500 | head -${N:-14}; python3 tools/sheet.py $O $2 ${3:-2}

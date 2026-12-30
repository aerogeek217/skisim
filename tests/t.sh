#!/bin/bash
# t.sh resort test : runs one test and shows its last lines. T is the time limit in seconds, N is how many lines to show.
D=$(cd "$(dirname "$0")" && pwd); O=${OUT:-$D/out}; mkdir -p "$O"; L=$(command -v timeout || command -v gtimeout)
PG="g.html#$1" ${L:+$L ${T:-120}} node "$D/pic.cjs" "$D/$2.js" "x_$1_$2" > "$O/r_$1_$2.txt" 2>&1; c=$?; echo "== $1 $2 (exit $c)"; grep -v "GPU stall" "$O/r_$1_$2.txt" | tail -${N:-4} | cut -c1-420

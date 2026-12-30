#!/bin/bash
# ask.sh box name script [seconds]: hand a scene to an open browser and wait for its answer
D=$(cd "$(dirname "$0")" && pwd); B=${OUT:-$D/out}/$1; mkdir -p $B; rm -f $B/$2.out $B/$2.done; cp $3 $B/$2.tmp; mv $B/$2.tmp $B/$2.js; for ((i=0;i<${4:-80}*4;i++)); do [ -f $B/$2.done ] && { cat $B/$2.out; echo; exit; }; sleep .25; done; echo "no answer yet"

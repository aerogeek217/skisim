#!/bin/bash
# film.sh box tag "js settings" timeout
D=$(cd "$(dirname "$0")" && pwd); O=${OUT:-$D/out}; mkdir -p "$O"; cd "$O"; (echo "$3"; cat "$D/s_film.js") > s_film_$2.js; "$D/ask.sh" $1 $2 "$O/s_film_$2.js" ${4:-55} | grep -v "shot\|^$" ; python3 - $2 <<'P'
import glob,sys
from PIL import Image
t=sys.argv[1]; L=sorted(glob.glob(f'look_{t}_f*.jpg')) or sorted(glob.glob(f'*{t}_f*.jpg')); W,H=450,253
if not L: print('no pictures',t); sys.exit()
o=Image.new('RGB',(W*4,H*((len(L)+3)//4)))
for i,f in enumerate(L): o.paste(Image.open(f).resize((W,H)),(i%4*W,i//4*H))
o.save(f'film_{t}.jpg',quality=85)
P

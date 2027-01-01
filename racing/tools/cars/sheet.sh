#!/bin/bash
# Build several cars in parallel and render a contact sheet: sheet.sh "a b c" "f34,r34"
S=${SCRATCH:-/tmp/claude-0/s/156575048547/scratchpad}
export X; echo $1 | tr ' ' '\n' | xargs -P4 -I{} sh -c 'python3 build.py {} $X 2>&1 | tail -4'
export X; echo $1 | tr ' ' '\n' | PW=640 xargs -P4 -I{} sh -c "$S/dl/blender/blender -b -t 1 -P preview.py -- {} $S/prev/{}_%.jpg $2 '' 8 >$S/prev/bl_{}.log 2>&1"
python3 - "$S/prev" "$1" "$2" <<'P'
import sys,os
from PIL import Image
p,n,v=sys.argv[1],sys.argv[2].split(),sys.argv[3].split(',')
W=Image.new('RGB',(640*len(v),360*len(n)))
for i,a in enumerate(n):
    for j,b in enumerate(v):
        f=f'{p}/{a}_{b}.jpg'
        if os.path.exists(f): W.paste(Image.open(f).resize((640,360)),(640*j,360*i))
W.save(p+'/sheet.jpg',quality=88)
P

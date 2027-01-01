#!/bin/bash
# Build a car and render previews in parallel: shots.sh name "f34 r34 side" [samples]
S=${SCRATCH:-/tmp/claude-0/s/156575048547/scratchpad}
python3 build.py $1 || exit 1
for v in $2; do timeout 200 $S/dl/blender/blender -b -t 2 -P preview.py -- $1 $S/prev/$1_%.jpg $v "" ${3:-16} >$S/prev/bl_$v.log 2>&1 & done; wait
python3 - "$S/prev/$1_" $2 <<'P'
import sys
from PIL import Image
p,vs=sys.argv[1],sys.argv[2:]
ims=[Image.open(p+v+'.jpg') for v in vs]
n=2 if len(ims)>1 else 1
W=Image.new('RGB',(960*n,540*((len(ims)+n-1)//n)))
for k,i in enumerate(ims): W.paste(i,(960*(k%n),540*(k//n)))
W.save(p+'all.jpg',quality=88)
P

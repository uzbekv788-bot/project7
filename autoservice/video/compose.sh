#!/usr/bin/env bash
# Joins the Remotion workshop scenes and the HyperFrames Tashkent scene into the hero loop.
set -euo pipefail
cd "$(dirname "$0")"
OUT=../public/video
mkdir -p "$OUT"
GRADE="eq=contrast=1.06:saturation=1.05,colorbalance=bs=0.05:bm=0.02:rh=0.02,noise=alls=7:allf=t,vignette=PI/4.5"
# 1) crossfade 9 s workshop into 4.5 s city/plate, grade, grain, vignette
ffmpeg -loglevel error -y -i out/workshop.mp4 -i out/tashkent.mp4 -filter_complex \
  "[0:v]fps=30,format=yuv420p[a];[1:v]fps=30,format=yuv420p[b];[a][b]xfade=transition=fade:duration=0.5:offset=8.5,${GRADE},format=yuv420p[v]" \
  -map "[v]" -c:v libx264 -preset slow -crf 16 out/master.mp4
# 2) web encodes
ffmpeg -loglevel error -y -i out/master.mp4 -vf scale=1600:-2 -c:v libx264 -profile:v high -preset slow -crf 27 -movflags +faststart -an "$OUT/hero.mp4"
ffmpeg -loglevel error -y -i out/master.mp4 -vf scale=1600:-2 -c:v libvpx-vp9 -b:v 0 -crf 40 -row-mt 1 -an "$OUT/hero.webm"
# 3) poster and stills for the site sections
ffmpeg -loglevel error -y -ss 2.2 -i out/master.mp4 -frames:v 1 -vf scale=1600:-2 -q:v 4 "$OUT/hero-poster.jpg"
ffmpeg -loglevel error -y -ss 2.6 -i out/master.mp4 -frames:v 1 -vf scale=1200:-2 -q:v 4 "$OUT/still-lift.jpg"
ffmpeg -loglevel error -y -ss 4.4 -i out/master.mp4 -frames:v 1 -vf scale=1200:-2 -q:v 4 "$OUT/still-brake.jpg"
ffmpeg -loglevel error -y -ss 7.3 -i out/master.mp4 -frames:v 1 -vf scale=1200:-2 -q:v 4 "$OUT/still-diag.jpg"
ffmpeg -loglevel error -y -ss 11.6 -i out/master.mp4 -frames:v 1 -vf scale=1200:-2 -q:v 4 "$OUT/still-plate.jpg"
ffmpeg -loglevel error -y -ss 9.9 -i out/master.mp4 -frames:v 1 -vf "scale=1200:-2,eq=brightness=0.04:contrast=1.1" -q:v 4 "$OUT/still-drive.jpg"
ls -la "$OUT"

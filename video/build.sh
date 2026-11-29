#!/usr/bin/env bash
# Builds video/nine-seconds.mp4 from scratch:
#   1. reads make.fun's press manifest and downloads the 9:16 transparent referral end card it lists, checking its
#      sha256 against the manifest (the card is used as it is: laid over the last seconds, its last frame held);
#   2. fetches the two fonts (Inter, JetBrains Mono) from Google Fonts;
#   3. renders the scene and the typed referral code to PNG frames (render.mjs, Playwright's Chromium);
#   4. synthesises the soundtrack (sound.mjs);
#   5. composes it all with ffmpeg: scene, then the card from 14.8 s, then the typed code, then the sound.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
cache="$here/cache"; frames="$here/frames"
mkdir -p "$cache/fonts" "$frames"

FPS=30
DUR=19.0
CARD=14.8          # must match CARD in scene.html and sound.mjs

# 1. the end card, from the manifest
curl -fsS https://make.fun/press/manifest.json -o "$cache/manifest.json"
read -r card_url card_sha < <(node -e '
  const m = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
  const url = m.referral_card.fields["9:16"].card;
  const f = m.referral_card.files.find(f => f.url === url);
  if (!f || f.width !== 1080 || f.height !== 1920 || !f.alpha) { console.error("no 9:16 transparent card"); process.exit(1); }
  console.log(f.url, f.sha256);' "$cache/manifest.json")
curl -fsS "$card_url" -o "$cache/card.webm"
echo "$card_sha  $cache/card.webm" | sha256sum -c -

# 2. fonts
curl -fsS -o "$cache/fonts/inter.woff2" \
  https://fonts.gstatic.com/s/inter/v20/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa1ZL7.woff2
curl -fsS -o "$cache/fonts/jetbrains-mono.woff2" \
  https://fonts.gstatic.com/s/jetbrainsmono/v24/tDbv2o-flEEny0FZhsfKu5WU4zr3E_BX0PnT8RD8yKwBNntkaToggR7BYRbKPxDcwg.woff2

# 3. frames
rm -f "$frames"/*.png
node "$here/render.mjs" --fps "$FPS" --dur "$DUR" --out "$frames"

# 4. sound
node "$here/sound.mjs" "$cache/sound.wav" "$DUR"

# 5. compose. The card (60 fps VP9 with alpha, decoded by libvpx to keep the alpha) starts at CARD and its last frame
#    holds to the end; the typed code layer starts at the same frame. Everything is composed in RGB, then converted
#    once to BT.709 4:2:0 for H.264.
ffmpeg -v error -y \
  -framerate "$FPS" -i "$frames/scene_%05d.png" \
  -c:v libvpx-vp9 -i "$cache/card.webm" \
  -framerate "$FPS" -i "$frames/code_%05d.png" \
  -i "$cache/sound.wav" \
  -filter_complex "\
[1:v]fps=$FPS,format=rgba,setpts=PTS-STARTPTS+$CARD/TB[card];\
[2:v]format=rgba,setpts=PTS-STARTPTS+$CARD/TB[code];\
[0:v]format=rgb24[bg];\
[bg][card]overlay=eof_action=repeat:format=rgb[withcard];\
[withcard][code]overlay=eof_action=repeat:format=rgb,\
scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v];\
[3:a]loudnorm=I=-16:TP=-1.5:LRA=14[a]" \
  -map "[v]" -map "[a]" -t "$DUR" \
  -c:v libx264 -preset slow -crf 17 -profile:v high -r "$FPS" \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
  -c:a aac -b:a 192k -ar 48000 -movflags +faststart \
  "$here/nine-seconds.mp4"

ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate \
  -of compact "$here/nine-seconds.mp4"

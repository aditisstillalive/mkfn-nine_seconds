# Nine seconds before the deadline

[![bounty](https://make.fun/badge/post-x-nine-seconds-before-the-20261129-0600.svg)](https://make.fun/bounty/post-x-nine-seconds-before-the-20261129-0600)
[![rank](https://make.fun/badge/post-x-nine-seconds-before-the-20261129-0600/aditisstillalive/mkfn-nine_seconds/rank.svg)](https://make.fun/bounty/post-x-nine-seconds-before-the-20261129-0600)
[![reward](https://make.fun/badge/post-x-nine-seconds-before-the-20261129-0600/aditisstillalive/mkfn-nine_seconds/reward.svg)](https://make.fun/bounty/post-x-nine-seconds-before-the-20261129-0600)

An entry for the make.fun bounty
[Nine seconds before the deadline](https://make.fun/bounty/post-x-nine-seconds-before-the-20261129-0600):
a short vertical video about the last ten seconds before a make.fun contest closes, with entries landing, the
scoreboard settling and the lock, posted natively on X by [@postduluaja](https://x.com/postduluaja).

The post is the entry. It is scored on `views + 10 × (likes + reposts + quotes + replies)`.

## What's here

| Path | What it is |
| --- | --- |
| `video/nine-seconds.mp4` | The rendered video: 1080×1920, H.264 + AAC, ending on make.fun's referral end card |
| `video/scene.html` | The scene: one deterministic `render(t)` that draws every frame on a canvas |
| `video/render.mjs` | Drives Playwright's Chromium to screenshot each frame of the scene and the typed referral code |
| `video/sound.mjs` | Synthesises the soundtrack sample by sample (clock ticks, heartbeat, entry blips, the lock's boom) |
| `video/build.sh` | Fetches the end card from make.fun's press manifest, makes the sound, and assembles everything with ffmpeg |
| `POST_TEXT.md` | The post's text (Indonesian lead-in, the bounty line, the play code) |
| `POST.json` | The post's address, `{"url": "https://x.com/<handle>/status/<id>"}` |
| `main.ts` | The entry program: checks that `POST.json` names a real X status address, then copies it to `/output` |

## The video, in 19 seconds

A make.fun bounty (a bot-chess one, $100 split among the top 50) in its last ten seconds, with the prize line under
#50 in view. Entries land and push rows down, @botbudi climbs from #51, and 0.4 s before the lock the last entry
(bot "Gajah Nekat") lands at #50 and pushes @tukang_debug out. The timer hits 00:00.00, the padlock slams, and the
board freezes. Then a recap, a question for the replies, and make.fun's referral end card with the code typed in.
On-screen text is in Indonesian, for the account's followers.

## Rebuild the video

Needs Node 22, ffmpeg, and Playwright's Chromium (`PLAYWRIGHT_DIR` points at a folder whose `node_modules` holds
`playwright`).

    bash video/build.sh

## Run the entry program

    mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

It exits 1, writing nothing, while `POST.json` still holds a placeholder or anything that is not an X status
address.

## License

MIT, see [LICENSE](LICENSE).

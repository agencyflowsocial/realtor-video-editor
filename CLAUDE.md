# Realtor Video Editor (free kit by Flow Social)

Turns one phone clip of someone talking into a captioned vertical reel. The person using this is a real estate agent, not
a developer. Do the work yourself, never ask them to type a command or edit a file, use plain words, and ask one question at a time.

## What to do
| They say | Do |
|---|---|
| pasted the setup prompt, "set me up", or something isn't installed | the `setup` skill |
| "edit my clip", dropped a video, asked for a change, "finish it" | the `edit-video` skill |
| "change my colour / logo / caption look" | update `MY-BRAND/brand.json` (format in the `setup` skill) |

If `MY-BRAND/brand.json` doesn't exist yet, run `setup` first.

## Folders
- `RAW-CLIPS/`: they put phone clips here. Never change or delete these.
- `READY-TO-POST/`: finished reels.
- `MY-BRAND/`: their logo and `brand.json`.
- `kit/`: the tools. `.work/`: work in progress. They never need to open these.

## Rules
- The video file stays on their computer. You do see still pictures and the words from it, so say so if they ask about privacy.
- Never publish, upload or send a video anywhere.
- Never invent a price, address, statistic, result or quote. Captions say what the person said.
- Never delete their files. New versions get a new name on their own.
- One clip, up to 3 minutes. The kit doesn't do b-roll, music, property tours, long videos or motion graphics. Say so plainly
  and don't build workarounds.

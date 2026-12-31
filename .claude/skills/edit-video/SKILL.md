---
name: edit-video
description: Edit one talking-head phone clip into a vertical reel with clean cuts, captions, an opening title and an end card. Use when the user adds or names a video, says "edit my clip", "add captions", asks for a change to an edit ("bigger captions", "cut that part"), or says "finish it" or "export".
---

# Edit a clip

## 1. Read it
Use the clip they named, or the newest one in `RAW-CLIPS` (tell them which one).
```
node kit/start.mjs "RAW-CLIPS/<file>"
```
It prints the words with numbers, marks long pauses, and makes `raw-sheet.jpg`. Look at that picture.
Options: `--better` if names or words come out wrong, `--language french` for other languages, `--crop left` or `--crop right`
if a sideways clip cuts the person off.

## 2. Plan it
Write `.work/<name>/plan.json`:
```json
{
  "keep": [[0, 18], [26, 55]],
  "fix": { "53": "them" },
  "title": "3 numbers to check before a showing",
  "highlight": ["rate", "taxes"]
}
```
- **keep**: word numbers to keep, in the order they play. Drop false starts, repeated lines, "um", and warm-up talk. If they said a line
  twice, keep the best complete one, usually the last. Cut only between sentences or clear phrases. End on a finished sentence.
- Start on the strongest line. Don't change the meaning: never join pieces so they seem to say something they didn't.
- **fix**: corrects a caption by word number. Use it for spelling, names and numbers only. `""` hides a word. If you aren't sure of a name,
  street or price, ask.
- **title**: up to 8 words, taken from what they say. No clickbait and no claims they didn't make. Leave it empty if the opening line is enough.
- **highlight**: 2 to 5 single words that carry the point.

Optional: `titleSeconds` (3), `titleY` (270), `captionY` (1250), `look` ("clean", "bold", "box"), `callToAction` (this video only),
`endCard` (false hides it), `tighten` (false keeps the pauses).

## 3. Check it
```
node kit/build.mjs <name>
```
Look at every check picture it lists. Fix and run it again until:
- no text covers the face (move it with `captionY` or `titleY`; lower on screen is a bigger number);
- every name, number and address is right;
- it opens on a strong line and ends on a finished thought.

Then tell them in 3 or 4 short lines: how long it is, what you cut, the opening line, and anything you're unsure about. Show them the check
picture and ask: "Want any changes, or should I finish it?"

## 4. Finish it
When they say yes:
```
node kit/finish.mjs <name>
```
Look at the final picture it lists. If it reports a problem, fix it before you say it's done. Open the `READY-TO-POST` folder and ask them to watch
the video once with sound before posting, because you can't hear it. Offer to write the post caption.

## Changes
Change `plan.json`, run the check again, and say what changed. If they want something every time, such as a different look, save it in
`MY-BRAND/brand.json`.

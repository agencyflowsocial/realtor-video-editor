# Realtor Video Editor

A free kit from [Flow Social](https://flowsocial.co). Give Claude one phone clip and it cuts the pauses and mistakes, adds captions,
and gets it ready to post.

**New here? Open [START-HERE.md](START-HERE.md).** You need Claude Code, which comes with a paid Claude plan.

## What it does
- Cuts long pauses, false starts and repeated lines
- Makes it vertical (1080 x 1920) and evens out the sound
- Adds captions in one of three looks, clear of Instagram's buttons
- Adds an opening title and an end card with your name, brokerage and logo
- Makes changes when you ask in plain English

## What it doesn't do
B-roll, music, property tours, motion graphics, or turning long videos into clips. This is the simple version of the setup we use for clients.

## Want leads from your videos?
We build your ads free. You pay when they go live. [Book a call](https://api.leadconnectorhq.com/widget/booking/W3gqFdOMLY1nbb5993Jt).

## For the curious
Everything runs through Node: `start.mjs` reads the clip, `build.mjs` applies the edit and makes check pictures, `finish.mjs` makes the video.
Run the tests with `npm test`. MIT licensed; see [CREDITS.md](CREDITS.md).

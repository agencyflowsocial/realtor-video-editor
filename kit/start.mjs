#!/usr/bin/env node
// Step 1: read a clip. usage: node kit/start.mjs "<video>" [--better] [--language french] [--crop left|center|right]
// Makes .work/<name>/ with a vertical copy, the words and a picture sheet. The original file is never changed.
import fs from 'node:fs';
import path from 'node:path';
import { WORK, RAW, W, H, run, probe, tonemapFilter, slugify, main } from './lib.mjs';
import { transcribe } from './transcribe.mjs';
main(async () => {
  const [arg, ...rest] = process.argv.slice(2);
  const opt = k => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] : undefined; };
  const src = [arg, arg && path.join(RAW, arg)].find(f => f && fs.existsSync(f) && fs.statSync(f).isFile());
  if (!src) throw new Error(`Video not found: ${arg ?? '(none given)'}`);
  const info = probe(src);
  if (!info.hasAudio) throw new Error('This clip has no sound. The editor needs someone talking.');
  if (info.duration > 180) throw new Error('This clip is over 3 minutes. This free kit edits one short clip at a time. Trim it first, or film a shorter one.');
  const slug = slugify(src), P = path.join(WORK, slug);
  fs.mkdirSync(P, { recursive: true });
  const fps = [24, 25].includes(Math.round(info.fps)) ? Math.round(info.fps) : 30;
  const x = { left: '0', right: 'iw-ow' }[opt('--crop')] ?? '(iw-ow)/2';
  const vf = [...(info.hdr ? [tonemapFilter()] : []), `scale=${W}:${H}:force_original_aspect_ratio=increase`, `crop=${W}:${H}:${x}:(ih-oh)/2`, 'setsar=1', `fps=${fps}`, 'format=yuv420p'];
  console.log('Reading the clip…');
  run('ffmpeg', ['-v', 'error', '-y', '-i', src, '-map', '0:v:0', '-map', '0:a:0', '-vf', vf.join(','), '-c:v', 'libx264', '-crf', '17', '-preset', 'fast', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', path.join(P, 'full.mp4')]);
  console.log('Listening to the words (on this computer)…');
  const words = await transcribe(path.join(P, 'full.mp4'), { better: rest.includes('--better'), language: opt('--language') });
  if (!words.length) throw new Error('No speech found in this clip.');
  fs.writeFileSync(path.join(P, 'words.json'), JSON.stringify(words, null, 1));
  const full = probe(path.join(P, 'full.mp4'));
  fs.writeFileSync(path.join(P, 'meta.json'), JSON.stringify({ slug, source: path.resolve(src), duration: full.duration, fps }, null, 2));
  if (!fs.existsSync(path.join(P, 'plan.json'))) fs.writeFileSync(path.join(P, 'plan.json'), JSON.stringify({ keep: [[0, words.length - 1]], fix: {}, title: '', highlight: [] }, null, 2));
  run('ffmpeg', ['-v', 'error', '-y', '-i', path.join(P, 'full.mp4'), '-vf', `fps=${8 / full.duration},scale=270:480,tile=4x2`, '-frames:v', '1', '-update', '1', path.join(P, 'raw-sheet.jpg')]);
  console.log(`\nName: ${slug}   ${full.duration}s${info.width > info.height ? '\nNote: this was filmed sideways, so the sides were cropped. If the person is off centre, run again with --crop left or --crop right.' : ''}`);
  console.log('\nWords (number:word). "|1.4s|" marks a long pause.');
  let line = '';
  words.forEach((w, i) => { const gap = i ? w.start - words[i - 1].end : 0; line += `${gap > 0.5 ? `\n|${gap.toFixed(1)}s| ` : ''}${i}:${w.text} `; });
  console.log(line.trim());
  console.log(`\nLook at: ${path.join(P, 'raw-sheet.jpg')}\nThen edit: ${path.join(P, 'plan.json')}`);
});

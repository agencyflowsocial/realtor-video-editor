#!/usr/bin/env node
// Step 3: make the finished video. usage: node kit/finish.mjs <name>
import fs from 'node:fs';
import path from 'node:path';
import { OUT, W, H, project, readJSON, run, probe, hyperframes, main } from './lib.mjs';
main(async () => {
  const P = project(process.argv[2]), built = readJSON(path.join(P, 'built.json'), null), meta = readJSON(path.join(P, 'meta.json'));
  if (!built || built.plan !== fs.statSync(path.join(P, 'plan.json')).mtimeMs) throw new Error(`The plan changed since the last check. Run node kit/build.mjs ${process.argv[2]} first.`);
  fs.mkdirSync(OUT, { recursive: true });
  const base = path.basename(meta.source, path.extname(meta.source));
  let out = path.join(OUT, `${base}-reel.mp4`); for (let i = 2; fs.existsSync(out); i++) out = path.join(OUT, `${base}-reel-${i}.mp4`);
  console.log('Making the video. This can take a few minutes…');
  hyperframes(['render', P, '-q', 'standard', '-f', String(meta.fps), '-o', out]);
  const v = probe(out), problems = [];
  if (v.width !== W || v.height !== H) problems.push(`wrong size: ${v.width}x${v.height}`);
  if (!v.hasAudio) problems.push('no sound');
  if (Math.abs(v.duration - built.duration) > 0.3) problems.push(`length is ${v.duration}s, expected ${built.duration}s`);
  const black = [...run('ffmpeg', ['-hide_banner', '-i', out, '-vf', 'blackdetect=d=0.1:pix_th=0.04', '-an', '-f', 'null', '-'], { allowFail: true }).err.matchAll(/black_start:([\d.]+)/g)].map(m => m[1]);
  if (black.length) problems.push(`black picture at ${black.join(', ')}s`);
  const sheet = path.join(P, 'final-sheet.jpg');
  run('ffmpeg', ['-v', 'error', '-y', '-i', out, '-vf', `fps=${12 / v.duration},scale=270:480,tile=6x2`, '-frames:v', '1', '-update', '1', sheet]);
  console.log(`\n${problems.length ? `✗ Problems: ${problems.join('; ')}` : '✓ Size, sound, length and picture are fine'}\nVideo: ${out}   (${v.duration}s, ${(fs.statSync(out).size / 1048576).toFixed(1)} MB)\nLook at: ${sheet}`);
  if (problems.length) process.exitCode = 2;
});

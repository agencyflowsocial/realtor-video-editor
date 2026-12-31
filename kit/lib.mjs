// Shared helpers. Works on Mac and Windows. Every video tool comes from node_modules, so nothing else is installed.
// Adapted from the Flow Social Vibe Editing template (MIT).
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const KIT = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(KIT, '..');
export const WORK = path.join(ROOT, '.work');
export const RAW = path.join(ROOT, 'RAW-CLIPS');
export const OUT = path.join(ROOT, 'READY-TO-POST');
export const BRAND_DIR = path.join(ROOT, 'MY-BRAND');
export const W = 1080, H = 1920;

const require = createRequire(import.meta.url);
export function tools() {
  try {
    const hf = require.resolve('hyperframes/package.json');
    const bin = JSON.parse(fs.readFileSync(hf, 'utf8')).bin;
    return { ffmpeg: require('ffmpeg-static'), ffprobe: require('ffprobe-static').path, hyperframes: path.join(path.dirname(hf), typeof bin === 'string' ? bin : bin.hyperframes) };
  } catch { return null; }
}

export function run(cmd, args, { allowFail = false, cwd, binary = false } = {}) {
  const t = tools();
  if (!t) throw new Error('The kit is not installed yet. Run: npm install');
  const real = { ffmpeg: t.ffmpeg, ffprobe: t.ffprobe }[cmd] ?? cmd;
  const env = { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1', DO_NOT_TRACK: '1' };
  const key = Object.keys(env).find(k => k.toLowerCase() === 'path') ?? 'PATH';
  env[key] = [path.dirname(t.ffmpeg), path.dirname(t.ffprobe), env[key]].join(path.delimiter);
  const r = spawnSync(real, args, { encoding: binary ? 'buffer' : 'utf8', maxBuffer: 1 << 30, cwd, env });
  if (r.error && !allowFail) throw new Error(`could not run ${cmd}: ${r.error.message}`);
  if (r.status !== 0 && !allowFail) throw new Error(`${path.basename(cmd)} failed: ${String(r.stderr || r.stdout || '').trim().split('\n').slice(-8).join('\n')}`);
  return { out: r.stdout ?? '', err: r.stderr ?? '', code: r.status };
}
export const hyperframes = (args, opt) => run(process.execPath, [tools().hyperframes, ...args], opt);

export function probe(file) {
  const j = JSON.parse(run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file]).out);
  const v = j.streams.find(s => s.codec_type === 'video');
  if (!v) throw new Error('That file has no video in it.');
  const [n, d] = String(v.r_frame_rate || '30/1').split('/').map(Number);
  const rot = Math.abs(+(v.tags?.rotate ?? v.side_data_list?.find(x => x.rotation != null)?.rotation ?? 0));
  const swap = rot === 90 || rot === 270;
  return {
    duration: +(+j.format.duration).toFixed(3), width: swap ? v.height : v.width, height: swap ? v.width : v.height,
    fps: +(n / (d || 1)).toFixed(3), hdr: ['arib-std-b67', 'smpte2084'].includes(v.color_transfer), hasAudio: j.streams.some(s => s.codec_type === 'audio'),
  };
}

// iPhone HDR → normal colour
export function tonemapFilter() {
  if (/\bzscale\b/.test(run('ffmpeg', ['-hide_banner', '-filters'], { allowFail: true }).out)) return 'zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p';
  return 'colorspace=all=bt709:iall=bt2020:fast=1,format=yuv420p';
}

// 16 kHz mono samples
export function samples(file) {
  const b = run('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], { binary: true }).out;
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length - (b.length % 4)));
}
// loudness every 10 ms, in dB
export function envelope(pcm) {
  const out = [];
  for (let i = 0; i + 160 <= pcm.length; i += 160) { let s = 0; for (let k = 0; k < 160; k++) s += pcm[i + k] ** 2; out.push(10 * Math.log10(s / 160 + 1e-12)); }
  return out;
}

// Whisper chunks → [{text,start,end}], joining split tokens ("1," + "600", "pre-" + "construction")
export function cleanWords(chunks) {
  const o = [];
  for (const c of chunks) {
    const text = String(c.text ?? '').trim(); if (!text) continue;
    const start = +(c.timestamp?.[0] ?? o.at(-1)?.end ?? 0).toFixed(2), end = +(c.timestamp?.[1] ?? start + 0.3).toFixed(2);
    const p = o.at(-1);
    if (p && (/-$/.test(p.text) || /^[-,.%!?]/.test(text) || (/^\d/.test(text) && /\d,$/.test(p.text)))) { p.text += text; p.end = end; }
    else o.push({ text, start, end: Math.max(end, start + 0.04) });
  }
  return o;
}

export const readJSON = (f, fb) => { if (!fs.existsSync(f)) return fb; try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new Error(`${path.basename(f)} has a typo in it: ${e.message}`); } };
export const slugify = s => path.basename(s, path.extname(s)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'clip';
export function project(slug) {
  const dir = path.join(WORK, String(slug || ''));
  if (!slug || !fs.existsSync(path.join(dir, 'meta.json'))) throw new Error(`No clip called "${slug}". Start one with: node kit/start.mjs "<video>"`);
  return dir;
}
export function main(fn) { fn().catch(e => { console.error(`\nProblem: ${e.message}`); process.exit(1); }); }

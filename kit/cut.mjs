// Works out where to cut, then cuts. The edges come from the real sound level, not only the transcript,
// so words don't get clipped. Adapted from the Flow Social Vibe Editing template (MIT).
import path from 'node:path';
import { run, samples, envelope } from './lib.mjs';

const PAUSE = 0.45;   // pauses longer than this get shortened

export function checkKeep(keep, n) {
  if (!Array.isArray(keep) || !keep.length) throw new Error('plan.json needs "keep", for example [[0, 24]]');
  for (const s of keep) if (!Array.isArray(s) || !Number.isInteger(s[0]) || !Number.isInteger(s[1]) || s[0] < 0 || s[1] >= n || s[0] > s[1]) throw new Error(`"keep" has a range that doesn't exist: ${JSON.stringify(s)}. Words go from 0 to ${n - 1}.`);
  return keep;
}

// → [{start,end,from,to}] in seconds of the full clip, on whole frames
export function plan({ words, keep, env, duration, fps, tighten = true, moves = () => 0 }) {
  checkKeep(keep, words.length);
  const spans = [];
  for (const [a, b] of keep) {
    let cur = a;
    if (tighten) for (let i = a; i < b; i++) if (words[i + 1].start - words[i].end > PAUSE && moves(words[i].end, words[i + 1].start) <= 14) { spans.push([cur, i]); cur = i + 1; }
    spans.push([cur, b]);
  }
  const db = t => env[Math.max(0, Math.min(env.length - 1, Math.round(t * 100)))] ?? -99;
  const level = w => { const v = env.slice(Math.round(w.start * 100), Math.round(w.end * 100) + 1).sort((p, q) => q - p); return v.length ? v[Math.floor(v.length * 0.3)] : -30; };
  // Quiet is judged against the room: soft sounds like "s" and "f" are far below the voice but above the background.
  const room = [...env].sort((p, q) => p - q)[Math.floor(env.length * 0.05)] ?? -90;
  const limit = w => { const l = level(w); return Math.min(l - 12, Math.max(room + 8, l - 28)); };
  // A real gap is at least 120 ms of quiet. Shorter dips happen inside words (the "s-t" in "most") and must not be cut.
  const quiet = (t, dir, th) => { for (let k = 0; k < 12; k++) { const at = t + dir * k * 0.01; if (at < 0 || at > duration) return true; if (db(at) >= th) return false; } return true; };
  const onset = (w, low) => { const th = limit(w), stop = Math.max(low, w.start - 0.5); for (let t = w.start + 0.02; t > stop; t -= 0.01) if (quiet(t, -1, th)) return Math.max(low, t - 0.03); return stop; };
  const decay = (w, high) => { const th = limit(w), stop = Math.min(high, w.end + 0.5); for (let t = w.end - 0.02; t < stop; t += 0.01) if (quiet(t, 1, th)) return Math.min(high, t + 0.06); return stop; };
  const lastFrame = Math.floor(duration * fps);
  return spans.map(([a, b]) => {
    const prev = words[a - 1], next = words[b + 1];
    const s = Math.max(0, onset(words[a], prev ? prev.end : 0)), e = Math.min(duration, decay(words[b], next ? next.start : duration));
    const f0 = Math.floor(s * fps + 1e-6), f1 = Math.min(lastFrame, Math.max(f0 + 1, Math.ceil(e * fps - 1e-6)));
    return { start: f0 / fps, end: f1 / fps, from: a, to: b };
  });
}

// word times after the cut
export function retime(words, segs) {
  const out = []; let t = 0;
  for (const s of segs) {
    for (let i = s.from; i <= s.to; i++) { const c = x => +(Math.max(0, Math.min(s.end, x) - s.start) + t).toFixed(3); out.push({ ...words[i], i, start: c(words[i].start), end: c(words[i].end) }); }
    t += s.end - s.start;
  }
  return { words: out, duration: +t.toFixed(3) };
}

export function motionCheck(file) {
  const grab = t => run('ffmpeg', ['-v', 'error', '-ss', t.toFixed(3), '-i', file, '-frames:v', '1', '-vf', 'scale=64:-2,format=gray', '-f', 'rawvideo', '-'], { allowFail: true, binary: true }).out;
  return (t0, t1) => { const a = grab(t0), b = grab(t1); if (!a.length || a.length !== b.length) return 99; let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
}

export function cut(P, { words, keep, tighten, duration, fps }) {
  const full = path.join(P, 'full.mp4');
  const segs = plan({ words, keep, tighten, duration, fps, env: envelope(samples(full)), moves: motionCheck(full) });
  const fc = segs.flatMap((s, i) => {
    const d = s.end - s.start;
    return [`[0:v]trim=start_frame=${Math.round(s.start * fps)}:end_frame=${Math.round(s.end * fps)},setpts=PTS-STARTPTS[v${i}]`,
      `[0:a]atrim=start=${s.start.toFixed(5)}:end=${s.end.toFixed(5)},asetpts=PTS-STARTPTS,afade=t=in:d=0.012,afade=t=out:st=${Math.max(0, d - 0.03).toFixed(3)}:d=0.03[a${i}]`];
  });
  fc.push(`${segs.map((_, i) => `[v${i}][a${i}]`).join('')}concat=n=${segs.length}:v=1:a=1[v][m]`, '[m]loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]');
  run('ffmpeg', ['-v', 'error', '-y', '-i', full, '-filter_complex', fc.join(';'), '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-crf', '17', '-preset', 'fast', '-g', String(Math.round(fps / 2)), '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '192k', path.join(P, 'cut.mp4')]);
  run('ffmpeg', ['-v', 'error', '-y', '-i', path.join(P, 'cut.mp4'), '-vn', '-c:a', 'copy', path.join(P, 'voice.m4a')]);
  return { segs, ...retime(words, segs) };
}

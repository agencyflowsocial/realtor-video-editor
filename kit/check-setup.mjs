#!/usr/bin/env node
// Is this computer ready? usage: node kit/check-setup.mjs [--models]   (--models downloads the browser and speech model now)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, BRAND_DIR, tools, run, hyperframes, main } from './lib.mjs';
main(async () => {
  const rows = []; const add = (ok, name, fix) => rows.push({ ok, name, fix });
  add(+process.versions.node.split('.')[0] >= 22, `Node.js 22 or newer (this is ${process.versions.node})`, 'install the current LTS version from nodejs.org');
  const oldMac = process.platform === 'darwin' && process.arch === 'x64';
  add(!oldMac, 'A computer this kit supports', 'this kit needs a Mac with an Apple chip (M1 or newer) or a Windows PC. If this Mac does have an Apple chip, install the Apple silicon (arm64) version of Node');
  const t = tools();
  add(!!t, 'The kit\'s video tools', 'npm install');
  if (t) {
    add(run('ffmpeg', ['-version'], { allowFail: true }).code === 0, 'Video reader and writer', 'delete node_modules, then npm install');
    if (process.argv.includes('--models')) {
      console.log('Downloading the drawing browser and speech model (one time)…');
      add(hyperframes(['browser', 'ensure'], { allowFail: true }).code === 0, 'Drawing browser', 'npx hyperframes doctor');
      const { loadSpeech } = await import('./transcribe.mjs');
      let ok = true, why = ''; try { await loadSpeech(); } catch (e) { ok = false; why = e.message; }
      add(ok, 'Speech model', `check the internet connection and try again ${why}`);
    }
  }
  try { const s = fs.statfsSync(ROOT); const gb = Math.round(s.bavail * s.bsize / 1e9); add(gb >= 5, `Free disk space (${gb} GB)`, 'free up space; the kit needs about 5 GB'); } catch { /* not available */ }
  for (const r of rows) console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : `   fix: ${r.fix}`}`);
  console.log(`${fs.existsSync(path.join(BRAND_DIR, 'brand.json')) ? '✓' : '–'} Your brand details${fs.existsSync(path.join(BRAND_DIR, 'brand.json')) ? '' : '   (not set yet: the setup interview does this)'}`);
  const bad = rows.filter(r => !r.ok).length;
  console.log(bad ? `\n${bad} thing(s) to fix.` : '\nReady to edit.'); process.exitCode = bad ? 1 : 0;
});

#!/usr/bin/env node
// Step 2: apply plan.json and make a picture sheet to check. usage: node kit/build.mjs <name>
import fs from 'node:fs';
import path from 'node:path';
import { KIT, ROOT, BRAND_DIR, W, H, project, readJSON, run, hyperframes, main } from './lib.mjs';
import { cut } from './cut.mjs';
import { group, norm } from './captions.mjs';

const LOOKS = {
  clean: { size: 72, chars: 22, weight: 700, css: 'text-shadow:0 4px 18px rgba(0,0,0,.6),0 0 3px rgba(0,0,0,.5);color:#fff', upper: false },
  bold: { size: 78, chars: 17, weight: 800, css: 'color:#fff;-webkit-text-stroke:10px #000;paint-order:stroke fill', upper: true },
  box: { size: 60, chars: 24, weight: 700, css: 'background:var(--color);color:var(--on);padding:14px 28px 18px;border-radius:14px', upper: false },
};
const SAFE = { left: 70, right: 940, top: 250, bottom: 1450 };   // clear of Instagram's buttons
const END = 2.5;                                                // seconds the end card stays up
const KEYS = ['keep', 'tighten', 'fix', 'title', 'titleSeconds', 'titleY', 'highlight', 'captionY', 'look', 'endCard', 'callToAction'];
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const onColour = hex => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 150 ? '#111111' : '#FFFFFF'; };
// captions sit on video, so a dark brand colour gets lightened until it can be read
const readable = hex => { let c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); while (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2] < 165) c = c.map(v => Math.round(v + (255 - v) * 0.12)); return `rgb(${c.join(',')})`; };
const between = (v, lo, hi, name) => { if (typeof v !== 'number' || v < lo || v > hi) throw new Error(`"${name}" must be a number from ${lo} to ${hi}.`); return v; };

main(async () => {
  const P = project(process.argv[2]);
  const meta = readJSON(path.join(P, 'meta.json')), E = readJSON(path.join(P, 'plan.json')), brand = readJSON(path.join(BRAND_DIR, 'brand.json'), {});
  const words = readJSON(path.join(P, 'words.json'));
  const odd = Object.keys(E).filter(k => !KEYS.includes(k)); if (odd.length) throw new Error(`plan.json has settings this kit doesn't know: ${odd.join(', ')}. It knows: ${KEYS.join(', ')}.`);
  for (const [i, t] of Object.entries(E.fix || {})) { if (!words[i]) throw new Error(`"fix" points to word ${i}, which doesn't exist.`); words[i].text = String(t); }
  const lookName = E.look ?? brand.look ?? 'clean', look = LOOKS[lookName]; if (!look) throw new Error(`Caption look "${lookName}" doesn't exist. Choose: ${Object.keys(LOOKS).join(', ')}.`);
  const colour = brand.color ?? '#F5C542'; if (!/^#[0-9a-f]{6}$/i.test(colour)) throw new Error('The brand colour must look like #1A2B3C.');
  const capY = between(E.captionY ?? 1250, SAFE.top, SAFE.bottom - 110, 'captionY'), titleY = between(E.titleY ?? 270, SAFE.top, 1200, 'titleY');

  console.log('Cutting…');
  const c = cut(P, { words, keep: E.keep, tighten: E.tighten !== false, duration: meta.duration, fps: meta.fps });
  const shown = c.words.filter(w => w.text.trim());   // "fix" to "" hides a word from the captions
  const caps = group(shown, { chars: look.chars, duration: c.duration });
  const hot = new Set((E.highlight || []).map(norm));
  const hasEnd = E.endCard !== false && !!(brand.name || brand.brokerage);
  const total = +(c.duration + (hasEnd ? END : 0)).toFixed(3);
  const strip = t => look.upper ? t.replace(/[.,!?;:]+$/, '').toUpperCase() : t.replace(/[.,;:]+$/, '');
  const em = w => hot.has(norm(w.text)) ? ' class="em"' : '';

  const logo = brand.logo && fs.existsSync(path.join(BRAND_DIR, brand.logo)) ? `logo${path.extname(brand.logo)}` : null;
  if (brand.logo && !logo) console.log(`Note: logo "${brand.logo}" isn't in MY-BRAND, so the end card has no logo.`);
  if (logo) fs.copyFileSync(path.join(BRAND_DIR, brand.logo), path.join(P, logo));
  const titleEnd = Math.min(E.titleSeconds ?? 3, c.duration);
  const css = `
@font-face{font-family:'Poppins';src:url('fonts/Poppins-Medium.ttf');font-weight:500}
@font-face{font-family:'Poppins';src:url('fonts/Poppins-Bold.ttf');font-weight:700}
@font-face{font-family:'Poppins';src:url('fonts/Poppins-ExtraBold.ttf');font-weight:800}
:root{--color:${colour};--hot:${readable(colour)};--on:${onColour(colour)}}
*{box-sizing:border-box}html,body{margin:0;background:#000}
#main{position:relative;width:${W}px;height:${H}px;overflow:hidden;font-family:'Poppins',sans-serif}
.clip{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.layer{position:absolute;inset:0}
.cap,.title{position:absolute;left:${SAFE.left}px;width:${SAFE.right - SAFE.left}px;text-align:center;opacity:0}
.cap{top:${capY}px}.cap span.ct{display:inline-block;white-space:nowrap;line-height:1.15;font-size:${look.size}px;font-weight:${look.weight};${look.css}}
.cap .em{color:${lookName === 'box' ? 'inherit;text-decoration:underline;text-underline-offset:8px' : 'var(--hot)'}}
.title{top:${titleY}px}.title span{display:inline;font-size:68px;font-weight:800;line-height:1.38;color:#111;background:#fff;padding:6px 22px;border-radius:12px;-webkit-box-decoration-break:clone;box-decoration-break:clone}
#end{position:absolute;inset:0;background:var(--color);color:var(--on);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 130px;opacity:0}
#end img{max-width:520px;max-height:360px;margin-bottom:60px;object-fit:contain}
#end .cta{font-size:76px;font-weight:800;line-height:1.15;margin-bottom:50px}#end .n{font-size:52px;font-weight:700}#end .b,#end .p{font-size:40px;font-weight:500;margin-top:12px}`;
  const A = [], C = [];
  caps.forEach((g, i) => C.push(`ct.set('#c${i}',{opacity:1},${g.start});ct.fromTo('#c${i} .ct',{scale:.92},{scale:1,duration:.13,ease:'power2.out'},${g.start});ct.set('#c${i}',{opacity:0},${+g.end.toFixed(3)});`));
  if (E.title) A.push(`tl.set('#title',{opacity:1},0);tl.to('#title',{opacity:0,duration:.25},${+(titleEnd - 0.25).toFixed(3)});`);
  if (hasEnd) A.push(`tl.to('#end',{opacity:1,duration:.25},${c.duration});tl.from('#end > *',{y:36,opacity:0,duration:.45,stagger:.08,ease:'power3.out'},${+(c.duration + 0.1).toFixed(3)});`);
  const cta = E.callToAction ?? brand.callToAction;
  const html = `<!doctype html>
<!-- Made by kit/build.mjs. Change plan.json instead. -->
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=${W}, height=${H}"><title>${esc(meta.slug)}</title>
<script src="gsap.min.js"></script><style>${css}</style></head><body>
<div id="main" data-composition-id="main" data-start="0" data-width="${W}" data-height="${H}">
<video id="src" class="clip" src="cut.mp4" data-start="0" data-duration="${c.duration}" data-track-index="0" muted playsinline></video>
<div class="layer" style="z-index:10">${E.title ? `<div id="title" class="title"><span>${esc(E.title)}</span></div>` : ''}</div>
<div id="captions" class="layer" data-composition-id="captions" data-start="0" data-track-index="3" data-width="${W}" data-height="${H}" data-timeline-role="captions" data-track-kind="captions" data-caption-root="true" style="z-index:20">
${caps.map((g, i) => `<div id="c${i}" class="cap"><span class="ct">${g.words.map(w => `<span${em(w)}>${esc(strip(w.text))}</span>`).join(' ')}</span></div>`).join('\n')}
<script>(function(){var ct=gsap.timeline({paused:true});
${C.join('\n')}
ct.set({},{},${total});window.__timelines=window.__timelines||{};window.__timelines["captions"]=ct;})();</script></div>
${hasEnd ? `<div id="end" style="z-index:30">${logo ? `<img src="${logo}" alt="">` : ''}${cta ? `<div class="cta">${esc(cta)}</div>` : ''}<div class="n">${esc(brand.name)}</div>${brand.brokerage ? `<div class="b">${esc(brand.brokerage)}</div>` : ''}${brand.phone ? `<div class="p">${esc(brand.phone)}</div>` : ''}</div>` : ''}
<audio id="voice" src="voice.m4a" data-start="0" data-duration="${c.duration}" data-track-index="1" data-volume="1"></audio>
</div><script>
function fit(){document.querySelectorAll('.ct').forEach(function(e){e.style.fontSize='';var f=parseFloat(getComputedStyle(e).fontSize),i=0;while(e.offsetWidth>${SAFE.right - SAFE.left}&&i++<60){f*=.96;e.style.fontSize=f+'px';}});}
fit();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fit);
var tl=gsap.timeline({paused:true});
${A.join('\n')}
tl.set({},{},${total});window.__timelines=window.__timelines||{};window.__timelines["main"]=tl;
</script></body></html>`;
  fs.writeFileSync(path.join(P, 'index.html'), html);
  fs.copyFileSync(path.join(KIT, 'vendor', 'gsap.min.js'), path.join(P, 'gsap.min.js'));
  fs.cpSync(path.join(KIT, 'fonts'), path.join(P, 'fonts'), { recursive: true });
  fs.writeFileSync(path.join(P, 'hyperframes.json'), JSON.stringify({ $schema: 'https://hyperframes.heygen.com/schema/hyperframes.json' }));
  fs.writeFileSync(path.join(P, 'built.json'), JSON.stringify({ duration: total, plan: fs.statSync(path.join(P, 'plan.json')).mtimeMs }));

  const lint = hyperframes(['lint', P], { allowFail: true });
  if (lint.code !== 0) throw new Error(`The page has errors:\n${(lint.out + lint.err).trim().split('\n').slice(-15).join('\n')}`);

  // up to 11 moments: the opening, captions spread through the clip, and the end card
  const n = Math.min(caps.length, 10), picks = [...new Set(Array.from({ length: n }, (_, k) => Math.round(k * (caps.length - 1) / Math.max(1, n - 1))))];
  const times = picks.map(k => +Math.min(caps[k].start + 0.25, (caps[k].start + caps[k].end) / 2).toFixed(2)); if (hasEnd) times.push(+(total - 0.6).toFixed(2));
  console.log('Taking check pictures…');
  const snaps = path.join(P, 'check'); fs.rmSync(snaps, { recursive: true, force: true });
  hyperframes(['snapshot', P, '--no-end', '-o', snaps, '--at', times.join(','), '--timeout', '150000']);
  const sheets = fs.readdirSync(snaps).filter(f => /^contact-sheet.*\.jpg$/.test(f));

  console.log(`\n${meta.duration}s clip → ${total}s reel, ${c.segs.length} piece(s), ${caps.length} captions`);
  console.log(`Opens on: "${shown.slice(0, 7).map(w => w.text).join(' ')}"`);
  console.log(`Captions:\n${caps.map(g => `  ${g.start.toFixed(1).padStart(5)}s  ${g.words.map(w => w.text).join(' ')}`).join('\n')}`);
  console.log(`\nLook at: ${sheets.map(f => path.join(snaps, f)).join('\n         ')}\nWhen it's right: node kit/finish.mjs ${path.relative(path.join(ROOT, '.work'), P)}`);
});

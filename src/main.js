import * as THREE from 'three';
import CSS from './ui/style.css';
import { loadFonts } from './fonts.js';
import { Mountain } from './mountain.js';
import { Game, load } from './game.js';
import { QUALITY } from './world.js';
import { Ui } from './ui/ui.js';
import { ticket, ask } from './ui/ticket.js';
import { picked, choose, R, RESORTS } from './resort.js';
import rider from './rider.bin';
import riderfar from './riderfar.bin';
import ridermid from './ridermid.bin';
import beasts from './beasts.bin';
const b64 = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
const unz = async s => new Uint8Array(await new Response(new Blob([b64(s)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
const rest = () => new Promise(r => setTimeout(r, 0));
const ORDER = ['low', 'medium', 'high', 'ultra'];
function guess(gl) { const d = gl.getExtension('WEBGL_debug_renderer_info'), n = (d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) + '', mob = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 2 && /Mac/.test(navigator.platform)); if (/swiftshader|llvmpipe|software/i.test(n)) return 'low'; if (mob) return 'low'; if (/RTX [345]0[789]0|RTX 5|RX (79|78|69|90)|M[1-9] (Max|Ultra)/i.test(n)) return 'high'; if (/NVIDIA|GeForce|Radeon (RX|Pro)|M[2-9]( Pro)?\b|Apple M/i.test(n)) return 'medium'; if (/Intel|UHD|Iris|Radeon/i.test(n)) return 'low'; return 'medium'; }
async function main() {
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); const cv = document.getElementById('view'), root = document.getElementById('ui'); await loadFonts(); choose(picked() || await ask(root)); document.title = R.name; const T = ticket(root); await rest(); const r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); r.autoClear = false; const gl = r.getContext();
  // if a graphics card turns down one of the shaders, say so on screen instead of leaving a hole in the scenery
  const broken = []; let told = false; const tell = () => { if (told) return; told = true; const p = document.createElement('p'); p.className = 'sorry small'; p.setAttribute('role', 'alert'); p.textContent = 'Your graphics card couldn’t draw part of the mountain. Updating your browser or your graphics driver might fix it.'; root.append(p); setTimeout(() => p.remove(), 15000); };
  r.debug.onShaderError = (c, prog, v, f) => { const why = [c.getProgramInfoLog(prog), c.getShaderInfoLog(v), c.getShaderInfoLog(f)].filter(Boolean).join('\n'); broken.push(why); console.error('A shader was turned down by this graphics card:\n' + why); if (window.breck?.ui) tell(); }; if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('nofloat'); await rest();
  const saved = load(), force = new URLSearchParams(location.search).get('quality'); let q = ORDER.includes(force) ? force : saved.set.quality !== 'auto' ? saved.set.quality : (() => { try { return localStorage.getItem('breck-auto') || guess(gl); } catch { return guess(gl); } })(); const node = document.getElementById('mtn-' + R.id), mt = await Mountain.load(b64(node.textContent.trim())); for (const k in RESORTS) document.getElementById('mtn-' + k)?.remove(); T.punch('ground'); await rest(); const g = new Game(r, mt, saved, async n => { T.punch(n); await rest(); }); await g.init(q, { rider: await unz(rider), riderfar: await unz(riderfar), ridermid: await unz(ridermid), beasts: await unz(beasts) }); g.quality = q; const ui = new Ui(g, root); g.ui = ui; window.breck = g; if (broken.length) tell();
  // sharpness: how much of the full picture size to draw. Start where the last visit settled, so it doesn't have to be worked out again.
  const KEY = 'breck-sharp', kept = (() => { try { const k = JSON.parse(localStorage.getItem(KEY)); return k && k.q === q && k.v >= .55 && k.v <= 1 ? k.v : 1; } catch { return 1; } })(); let scale = kept, top = 1, tried = 0;
  const size = () => { const most = Math.sqrt(g.w.q.sharp * 1e6 / (innerWidth * innerHeight)), dpr = Math.min(devicePixelRatio || 1, 2, Math.max(most, .5)) * scale; g.w.resize(innerWidth, innerHeight, Math.max(.45, dpr)); }, keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ q, v: scale })); } catch { } }; ui.onresize = size; size(); ui.onset = k => { if (k === 'quality') { const n = g.set.quality; if (n !== 'auto') { ui.say('Reload the page to see the change.'); } } };
  await g.w.warm(); g.crash.xr.warm(); await rest(); g.openingView(); ui.openSign(); g.frame(1e-3); g.frame(1 / 60); await rest(); T.done(); let last = performance.now(), hidden = false, slow = 0, n = 0, good = 0, warm = 0, over = 0; const times = new Float64Array(40); document.addEventListener('visibilitychange', () => { hidden = document.hidden; g.audio.hush(hidden); last = performance.now(); if (hidden) g.save(); }); addEventListener('pagehide', () => g.save());
  let bad = 0; const loop = t => { requestAnimationFrame(loop); if (hidden) return; const raw = Math.min(.25, (t - last) / 1000); last = t; const dt = Math.min(.05, raw); try { if (!ui.map.on) g.frame(dt); ui.frame(dt); if (!g.opening || t > 4000) if (!ui.map.on && g.pl.speed < 20) ui.idle(3); bad = 0; } catch (e) { if (bad++ < 3) console.error(e); }
    // Keep it smooth. Changing sharpness causes a tiny hitch of its own, so only lower it when it's clearly needed, and only raise it when you're standing still, riding a lift or in a menu.
    warm += raw; if (warm > 2.5 && !ui.map.on && !g.photo) { times[n++] = raw * 1000; if (n === times.length) { n = 0; const ms = times.slice().sort((a, b) => a - b)[times.length >> 1];
      if (ms > 21.5) { good = 0; if (++over > 1 || ms > 34) { over = 0; if (scale > .56) { top = Math.min(top, scale * .97); scale = Math.max(.55, scale * (ms > 34 ? .78 : .88)); size(); keep(); warm = 1; } else { g.ease(++slow); if (slow === 4 && g.set.quality === 'auto') { const i = ORDER.indexOf(q); if (i > 0) try { localStorage.setItem('breck-auto', ORDER[i - 1]); } catch { } } } } }
      else { over = 0; if (ms < 17.4 && scale < top && tried < 4 && ++good > 24 && (g.menu || g.rides.riding || g.pl.speed < .5)) { scale = Math.min(top, scale * 1.12); size(); keep(); good = 0; tried++; warm = 1; } } } } }; requestAnimationFrame(loop); window.ready = true;
}
main().catch(e => { console.error(e); window.failed = 1; const d = document.getElementById('ui'); d.innerHTML = ''; const p = document.createElement('p'); p.className = 'sorry'; p.textContent = /nofloat|WebGL|context/i.test(e.message || '') ? 'Sorry, this needs a newer browser or graphics card. Try the latest Chrome, Edge, Firefox or Safari on a computer.' : 'Something went wrong. Try reloading the page.'; d.append(p); });

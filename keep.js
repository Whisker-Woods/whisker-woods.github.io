// Save codes: the whole game squeezed into text a grown-up can keep in Notes, or paste into the game somewhere else.
const $ = i => document.getElementById(i);
const pipe = async (bytes, T) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new T('deflate-raw'))).arrayBuffer());
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
export const pack = async o => 'WW1.' + b64(await pipe(new TextEncoder().encode(JSON.stringify(o)), CompressionStream)) + '.end';
export async function unpack(text) {
  const m = text.replace(/\s+/g, '').match(/WW1\.([A-Za-z0-9+/=]+)\.end/); if (!m) throw 0;
  const o = JSON.parse(new TextDecoder().decode(await pipe(Uint8Array.from(atob(m[1]), c => c.charCodeAt(0)), DecompressionStream)), (k, v) => typeof v === 'string' ? v.replace(/[<>"]/g, '') : v);
  if (!o || typeof o !== 'object' || typeof o.coins !== 'number' || !o.wear || !Array.isArray(o.own)) throw 0; return o;
}
// Safari forgets what a page inside another page saved as soon as Safari closes.
export const framed = (() => { try { return window.top !== window; } catch { return true; } })(), forgets = framed && /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
// In a Safari tab, saves can be cleared after a week without playing. The Home Screen icon keeps its own, lasting save.
const inTab = !framed && navigator.standalone === false;
export function keeper(S, KEY, leave) {
  const box = $('kbox'), msg = $('kmsg'), started = () => S.intro || S.coins > 0;
  const open = async load => { $('keep').hidden = false; $('kcopy').hidden = load; $('kload').hidden = !load; box.readOnly = !load; box.value = ''; $('kt').textContent = load ? 'Load a save code' : 'Save code'; msg.textContent = load ? 'Paste the whole code here, then tap Load this game. It replaces the game on this device.' : 'Copy this code and keep it somewhere safe, like Notes. It holds the game exactly as it is right now.'; if (!load) try { box.value = await pack(S); } catch { msg.textContent = 'This browser could not make a code.'; } };
  $('kx').onclick = () => { $('keep').hidden = true; };
  $('kcopy').onclick = async () => { let ok = false; box.focus(); box.select(); box.setSelectionRange(0, box.value.length); try { ok = document.execCommand('copy'); } catch { } if (!ok) try { await navigator.clipboard.writeText(box.value); ok = true; } catch { } msg.textContent = ok ? 'Copied! Now paste it into Notes.' : 'Press and hold the code, choose Select All, then Copy.'; };
  let sure = false; box.oninput = () => { sure = false; $('kload').textContent = 'Load this game'; };
  $('kload').onclick = async () => { let o; try { o = await unpack(box.value); } catch { msg.textContent = 'That code is not complete. Copy it again from the first letter to the last.'; return; } if (started() && !sure) { sure = true; $('kload').textContent = 'Yes, replace it'; msg.textContent = `This code is Day ${o.day || 1} with ${o.coins} coins. The game on this device now, Day ${S.day} with ${S.coins} coins, will be replaced.`; return; } try { localStorage.setItem(KEY, JSON.stringify(o)); leave(); location.reload(); } catch { msg.textContent = 'This browser is not letting the game save. Is this a Private tab?'; } };
  $('kopen').onclick = () => open(true); $('ksave').onclick = () => open(false); if (inTab) $('kwarn').textContent = 'Grown-ups: tap Share, then Add to Home Screen, and always play from that icon. Safari can clear the game here after a week without playing.'; $('kwarn').hidden = !forgets && !inTab; if (!framed) navigator.storage?.persist?.().catch(() => { });
}

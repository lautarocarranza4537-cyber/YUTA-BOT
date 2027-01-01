// Pool de GIFs de reacciones anime para Cocardo Bot.
//
// Adaptado del sistema de reacciones de Esdeath Bot (repo público de
// Jinn, jinnxd4-wq/Esdeath-bot_oficial, lib/reactionPool.js), con su
// idea central: solo GIFs de la acción EXACTA (o sinónimo real del
// mismo gesto), pool de URLs por acción desde APIs públicas sin clave
// y anti-repetición por chat. Sin claves ni APIs privadas de Esdeath.
//
// Fuentes (todas públicas, sin clave):
//  - nekos.best, waifu.pics, otakugifs, purrbot.site (en vivo)
//  - assets/anime-sfw.json: clips MP4 exactos por categoría
//    (lista tomada del assets/anime/sfw.json de Esdeath, sin seduce)
//
// Pensado para 1 GB de RAM: solo se guardan URLs, con topes chicos.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const POOL_MAX_PER_ACTION = 60;    // URLs máximas guardadas por acción
const MAX_ACTIONS = 80;            // acciones en caché (LRU)
const REFRESH_MS = 30 * 60 * 1000; // relleno en segundo plano si se usa
const REFRESH_SMALL_MS = 3 * 60 * 1000;
const SMALL_POOL = 24;
const DISCOVERY_MS = 24 * 60 * 60 * 1000;
const NET_TIMEOUT_MS = 5_000;
const RECENT_MAX = 30;             // últimos enviados por chat+acción
const RECENT_KEYS_MAX = 200;       // chats+acciones recordados

// Sinónimos REALES (mismo gesto): comando → categorías a probar.
// El propio nombre de la acción siempre se prueba primero.
export const EXACT_SYNONYMS = {
  eat: ['nom'],
  nope: ['no'],
  blowkiss: ['airkiss'],
  kisscheek: ['peck'],
  coffee: ['sip'],
  scream: ['shout'],
  snuggle: ['cuddle', 'nuzzle'],
  thinkhard: ['think'],
  angry: ['mad'],
  peek: ['lurk'],
};

// Último recurso (solo si no hay NI UN GIF exacto): acción parecida.
// Incluye los equivalentes que Cocardo ya usaba.
export const LAST_RESORT = {
  comfort: 'cuddle',
  bonk: 'punch',
  wave: 'happy',
  wink: 'blush',
  smile: 'happy',
  blowkiss: 'kiss',
  handhold: 'cuddle',
  highfive: 'clap',
  nope: 'pout',
  smug: 'laugh',
  stare: 'think',
  tickle: 'poke',
  love: 'blush',
  sad: 'cry',
  shy: 'blush',
  snuggle: 'cuddle',
  kisscheek: 'kiss',
  thinkhard: 'think',
  curious: 'think',
  push: 'yeet',
  kill: 'shoot',
  call: 'wave',
  coffee: 'sip',
  cold: 'shiver',
  cringe: 'facepalm',
  dramatic: 'shocked',
  draw: 'think',
  gaming: 'happy',
  heat: 'blush',
  jump: 'happy',
  peek: 'lurk',
  scared: 'shocked',
  sniff: 'nom',
  trip: 'fall',
  walk: 'run',
  bath: 'blush',
  drunk: 'blush',
  sing: 'dance',
};

// Categorías conocidas por fuente (respaldo si el descubrimiento
// en vivo falla). Listas verificadas por Esdeath el 2026-12-29.
const OTAKU_STATIC = ['airkiss','angrystare','bite','bleh','blush','brofist','celebrate','cheers','clap','confused','cool','cry','cuddle','dance','drool','evillaugh','facepalm','handhold','happy','headbang','hug','huh','kiss','laugh','lick','love','mad','nervous','no','nom','nosebleed','nuzzle','nyah','pat','peek','pinch','poke','pout','punch','roll','run','sad','scared','shout','shrug','shy','sigh','sing','sip','slap','sleep','slowclap','smack','smile','smug','sneeze','sorry','stare','stop','surprised','sweat','thumbsup','tickle','tired','wave','wink','woah','yawn','yay','yes'];
const PURRBOT_STATIC = ['angry','bite','blush','comfy','cry','cuddle','dance','feed','hug','kiss','lick','pat','poke','pout','slap','smile','tickle'];
const NEKOS_STATIC = ['angry','baka','bite','bleh','blowkiss','blush','bored','carry','clap','cry','cuddle','dance','facepalm','feed','handhold','handshake','happy','highfive','hug','kick','kiss','laugh','lurk','nod','nom','nope','nya','pat','peck','poke','pout','punch','run','salute','shake','shocked','shoot','shrug','sip','slap','sleep','smile','smug','spin','stare','teehee','think','thumbsup','tickle','wave','wink','yawn','yeet'];
const WAIFU_STATIC = ['bully','cuddle','cry','hug','kiss','lick','pat','smug','bonk','yeet','blush','smile','wave','highfive','handhold','nom','bite','glomp','slap','kill','kick','happy','wink','poke','dance','cringe'];

// Clips MP4 exactos locales (assets/anime-sfw.json).
let localClips = {};
try {
  const ruta = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'anime-sfw.json');
  const leido = JSON.parse(readFileSync(ruta, 'utf8'));
  if (leido && typeof leido === 'object') localClips = leido;
} catch {}
export function localExact(action) {
  const urls = localClips[action];
  return Array.isArray(urls) ? urls.filter((u) => typeof u === 'string') : [];
}

export function createReactionPool(opts = {}) {
  const fetchImpl = opts.fetch || globalThis.fetch;
  const now = opts.now || (() => Date.now());
  const log = opts.log || (() => {});
  const UA = opts.userAgent || 'CocardoBot/1.0';

  const pools = new Map(); // action -> { urls:[], at, filling }
  const discovery = {
    nekos: { set: new Set(NEKOS_STATIC), at: 0, live: false },
    otaku: { set: new Set(OTAKU_STATIC), at: 0, live: false },
    waifu: { set: new Set(WAIFU_STATIC), at: 0, live: false },
    purr: { set: new Set(PURRBOT_STATIC), at: 0, live: true },
  };
  let discovering = null;
  const recent = new Map(); // `${chat}|${action}` -> [urls]

  async function getJson(url, init = {}) {
    const res = await fetchImpl(url, {
      ...init,
      headers: { 'User-Agent': UA, Accept: 'application/json', ...(init.headers || {}) },
      signal: AbortSignal.timeout(NET_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  async function discover() {
    const t = now();
    const jobs = [];
    if (t - discovery.nekos.at > DISCOVERY_MS) {
      discovery.nekos.at = t;
      jobs.push(getJson('https://nekos.best/api/v2/endpoints').then((j) => {
        const gif = Object.entries(j || {})
          .filter(([, v]) => !v || !v.format || v.format === 'gif')
          .map(([k]) => k);
        if (gif.length) { discovery.nekos.set = new Set(gif); discovery.nekos.live = true; }
      }).catch((e) => log('nekos endpoints', e)));
    }
    if (t - discovery.otaku.at > DISCOVERY_MS) {
      discovery.otaku.at = t;
      jobs.push(getJson('https://api.otakugifs.xyz/gif/allreactions').then((j) => {
        const list = Array.isArray(j?.reactions) ? j.reactions : [];
        if (list.length) { discovery.otaku.set = new Set(list); discovery.otaku.live = true; }
      }).catch((e) => log('otaku allreactions', e)));
    }
    if (t - discovery.waifu.at > DISCOVERY_MS) {
      discovery.waifu.at = t;
      jobs.push(getJson('https://api.waifu.pics/endpoints').then((j) => {
        const list = Array.isArray(j?.sfw) ? j.sfw : [];
        // Solo categorías de reacción (waifu/neko/etc. son retratos).
        const keep = list.filter((c) => WAIFU_STATIC.includes(c));
        if (keep.length) { discovery.waifu.set = new Set(keep); discovery.waifu.live = true; }
      }).catch((e) => log('waifu endpoints', e)));
    }
    if (jobs.length) await Promise.all(jobs);
  }
  function ensureDiscovery() {
    if (!discovering) discovering = discover().finally(() => { discovering = null; });
    return discovering;
  }

  const categoriesFor = (action) => [action, ...(EXACT_SYNONYMS[action] || [])];

  // Cada fuente devuelve SOLO URLs de la categoría pedida.
  const sources = {
    async nekos(cat) {
      if (!discovery.nekos.set.has(cat)) return [];
      return getJson(`https://nekos.best/api/v2/${encodeURIComponent(cat)}?amount=20`)
        .then((j) => (j?.results || []).map((r) => r?.url).filter(Boolean))
        .catch(() => []);
    },
    async waifu(cat) {
      if (!discovery.waifu.set.has(cat)) return [];
      try {
        const j = await getJson(`https://api.waifu.pics/many/sfw/${encodeURIComponent(cat)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ exclude: [] }),
        });
        const files = Array.isArray(j?.files) ? j.files.filter(Boolean) : [];
        if (files.length) return files;
      } catch {}
      try {
        const j = await getJson(`https://api.waifu.pics/sfw/${encodeURIComponent(cat)}`);
        return j?.url ? [j.url] : [];
      } catch { return []; }
    },
    async otaku(cat) {
      if (!discovery.otaku.set.has(cat)) return [];
      const one = () => getJson(`https://api.otakugifs.xyz/gif?reaction=${encodeURIComponent(cat)}`)
        .then((j) => (j?.url ? [j.url] : []))
        .catch(() => []);
      const res = await Promise.all(Array.from({ length: 6 }, one));
      return res.flat();
    },
    async purr(cat) {
      if (!discovery.purr.set.has(cat)) return [];
      try {
        const j = await getJson(`https://api.purrbot.site/v2/list/sfw/${encodeURIComponent(cat)}/gif`);
        if (!j?.error && Array.isArray(j?.links)) return j.links.filter(Boolean);
      } catch {}
      try {
        const j = await getJson(`https://api.purrbot.site/v2/img/sfw/${encodeURIComponent(cat)}/gif`);
        return !j?.error && j?.link ? [j.link] : [];
      } catch { return []; }
    },
  };

  function touch(action) {
    let p = pools.get(action);
    if (p) { pools.delete(action); pools.set(action, p); return p; }
    p = { urls: [], at: 0, filling: null };
    pools.set(action, p);
    while (pools.size > MAX_ACTIONS) pools.delete(pools.keys().next().value);
    return p;
  }

  function merge(p, urls) {
    if (!urls?.length) return;
    const set = new Set(p.urls);
    for (const u of urls) {
      if (typeof u !== 'string' || !/^https?:\/\//i.test(u) || set.has(u)) continue;
      set.add(u);
      p.urls.push(u);
    }
    if (p.urls.length > POOL_MAX_PER_ACTION) {
      p.urls.splice(0, p.urls.length - POOL_MAX_PER_ACTION);
    }
  }

  function fill(action) {
    const p = touch(action);
    if (p.filling) return p.filling;
    p.at = now();
    p.filling = (async () => {
      // El descubrimiento va en paralelo: si una API tarda o cae,
      // las fuentes arrancan igual con las listas conocidas.
      ensureDiscovery().catch(() => {});
      const jobs = [];
      for (const cat of categoriesFor(action)) {
        for (const [name, fn] of Object.entries(sources)) {
          // Cada fuente se fusiona apenas termina: a los ~2,5 s ya hay algo.
          jobs.push(fn(cat).then((urls) => merge(p, urls)).catch((e) => log(`${name}:${cat}`, e)));
        }
      }
      await Promise.all(jobs);
    })().finally(() => { p.filling = null; });
    return p.filling;
  }

  // Candidatos EXACTOS (pool en vivo + clips locales exactos).
  // Espera como máximo waitMs si todavía no hay nada en caché.
  async function exactCandidates(action, waitMs = 2_500) {
    const p = touch(action);
    const local = localExact(action);
    const stale = now() - p.at > (p.urls.length < SMALL_POOL ? REFRESH_SMALL_MS : REFRESH_MS);
    if (!p.urls.length) {
      fill(action);
      // Espera corta con salida temprana: en cuanto hay candidatos
      // suficientes se responde; el resto del pool sigue en fondo.
      const t0 = now();
      while (now() - t0 < waitMs) {
        if (p.urls.length >= 12) break;
        if ((p.urls.length > 0 || local.length > 0) && now() - t0 >= 800) break;
        await new Promise((r) => setTimeout(r, 100));
      }
    } else if (stale) {
      fill(action); // segundo plano, sin frenar el envío
    }
    return [...new Set([...p.urls, ...local])];
  }

  async function lastResortCandidates(action, waitMs = 2_500) {
    const alt = LAST_RESORT[action];
    if (!alt || alt === action) return [];
    return exactCandidates(alt, waitMs);
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Primero los no enviados hace poco en este chat (al azar),
  // después los más viejos. Anti-repetición por chat+acción.
  function order(chatKey, action, urls) {
    const rec = recent.get(`${chatKey}|${action}`) || [];
    const recSet = new Set(rec);
    const fresh = urls.filter((u) => !recSet.has(u));
    const used = rec.filter((u) => urls.includes(u));
    // Los MP4 (clips locales Ellen) van PRIMERO: no necesitan ffmpeg
    // y raw.githubusercontent no bloquea IPs de datacenter como sí
    // hacen varias APIs de GIF. Antes todo se mezclaba al azar y los
    // 4 clips locales quedaban perdidos entre ~60 URLs de APIs: si
    // esas fallaban desde Cloady, la reacción salía solo texto.
    const esMp4 = (u) => /\.mp4(\?|$)/i.test(u);
    const ordenar = (lista) => [
      ...shuffle(lista.filter(esMp4)),
      ...shuffle(lista.filter((u) => !esMp4(u))),
    ];
    return [...ordenar(fresh), ...ordenar(used)];
  }

  function remember(chatKey, action, url) {
    const key = `${chatKey}|${action}`;
    const rec = recent.get(key) || [];
    const i = rec.indexOf(url);
    if (i >= 0) rec.splice(i, 1);
    rec.push(url);
    if (rec.length > RECENT_MAX) rec.splice(0, rec.length - RECENT_MAX);
    recent.delete(key);
    recent.set(key, rec);
    while (recent.size > RECENT_KEYS_MAX) recent.delete(recent.keys().next().value);
  }

  // Candidatos ordenados listos para intentar: exactos primero y,
  // solo si no hay ninguno, el último recurso parecido.
  async function orderedCandidates(action, chatKey, waitMs = 2_500) {
    let urls = await exactCandidates(action, waitMs);
    if (!urls.length) urls = await lastResortCandidates(action, waitMs);
    return order(chatKey || 'global', action, urls);
  }

  function stats() {
    const perAction = {};
    for (const [k, p] of pools) perAction[k] = p.urls.length;
    return {
      actions: pools.size,
      perAction,
      recentKeys: recent.size,
      localCategories: Object.keys(localClips).length,
      discovery: Object.fromEntries(
        Object.entries(discovery).map(([k, v]) => [k, { live: v.live, count: v.set.size }]),
      ),
    };
  }

  return { exactCandidates, lastResortCandidates, orderedCandidates, order, remember, stats, fill };
}

// Pool único del bot.
export const reactionPool = createReactionPool();

import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';

export type MakeHumanAssetSlot =
  | 'hair'
  | 'top'
  | 'outerwear'
  | 'bottom'
  | 'full_outfit'
  | 'footwear'
  | 'hat'
  | 'gloves'
  | 'facial_hair'
  | 'underwear'
  | 'accessory';

export interface MakeHumanCatalogItem {
  nid: number;
  title: string;
  slot: MakeHumanAssetSlot;
  rawCategory: string;
  license: string;
  author: string;
  description: string;
  thumbUrl: string;
  renderUrl: string;
  mhcloUrl: string;
  objUrl: string;
  mhmatUrl: string;
  diffuseUrl?: string;
}

export interface MakeHumanSearchResult extends MakeHumanCatalogItem {
  thumbProxyUrl: string;
  score: number;
}

export interface MakeHumanAssetSourceUrls {
  pageUrl: string;
  mhcloUrl: string;
  objUrl: string;
  mhmatUrl: string;
  diffuseUrl: string;
  thumbUrl: string;
  renderUrl: string;
}

export interface ParsedMhCloPayload {
  nid: number;
  title: string;
  slot: MakeHumanAssetSlot;
  rawCategory: string;
  author: string;
  license: string;
  sourceUrls: MakeHumanAssetSourceUrls;
  zDepth: number;
  xScale: [number, number, number]; // [vA, vB, refDistMeters]
  yScale: [number, number, number];
  zScale: [number, number, number];
  // Per unique cloth vertex (matches OBJ v index 0..M-1):
  // Flat array: stride 9 -> [v0, v1, v2, w0, w1, w2, dxM, dyM, dzM]
  bindings: number[];
  bindingCount: number;
  // Split face vertices for exact UV seams:
  // faceClothVertIdx: cloth vertex index (0..M-1) per render vertex
  faceClothVertIdx: number[];
  uvs: number[]; // 2 floats per render vertex
  indices: number[]; // triangle indices into render vertices
  deleteVerts: number[]; // base mesh vertices hidden underneath this garment
  diffuseColorHex: string;
  hasDiffuseTexture: boolean;
  textureProxyUrl: string | null;
  hasAlpha: boolean;
}

const CATALOG_PATH = path.resolve(process.cwd(), 'server/data/mh_community_catalog.json');
const CACHE_ROOT = path.resolve(process.cwd(), 'data/mh_cache');
const THUMB_CACHE_DIR = path.join(CACHE_ROOT, 'thumbs');
const ASSET_CACHE_DIR = path.join(CACHE_ROOT, 'assets');

const ALLOWED_MH_HOSTS = new Set([
  'files.makehumancommunity.org',
  'www.makehumancommunity.org',
  'static.makehumancommunity.org',
]);

let cachedCatalog: MakeHumanCatalogItem[] | null = null;
let catalogByNid: Map<number, MakeHumanCatalogItem> | null = null;

export function loadMakeHumanCatalog(): MakeHumanCatalogItem[] {
  if (cachedCatalog) return cachedCatalog;
  if (!fs.existsSync(CATALOG_PATH)) {
    cachedCatalog = [];
    catalogByNid = new Map();
    return cachedCatalog;
  }
  const raw = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf-8')) as MakeHumanCatalogItem[];
  cachedCatalog = raw;
  catalogByNid = new Map(raw.map((it) => [it.nid, it]));
  return cachedCatalog;
}

export function getCatalogItemByNid(nid: number): MakeHumanCatalogItem | null {
  if (!catalogByNid) loadMakeHumanCatalog();
  return catalogByNid?.get(nid) || null;
}

function assertSafeMakeHumanUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Protocolo de URL não permitido.');
  }
  if (!ALLOWED_MH_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error(`Host não permitido para asset MakeHuman: ${parsed.hostname}`);
  }
  return parsed.toString();
}

// Bilingual PT-BR -> EN fashion & hair synonym map so Portuguese queries match MakeHuman's English catalog!
const PT_TO_EN_SYNONYMS: Record<string, string[]> = {
  jaqueta: ['jacket', 'leather', 'biker', 'bomber', 'coat'],
  casaco: ['coat', 'trench', 'overcoat', 'jacket', 'cloak', 'parka'],
  sobretudo: ['trench', 'trenchcoat', 'overcoat', 'longcoat', 'coat'],
  capa: ['cape', 'cloak', 'mantle'],
  moletom: ['hoodie', 'sweatshirt', 'sweater', 'hood'],
  camisa: ['shirt', 'blouse', 'button', 'collar'],
  camiseta: ['tshirt', 't-shirt', 'shirt', 'tee', 'top'],
  regata: ['tank', 'tanktop', 'singlet', 'vest', 'top'],
  sueter: ['sweater', 'pullover', 'jumper', 'knit'],
  blusa: ['blouse', 'top', 'shirt', 'sweater'],
  colete: ['vest', 'waistcoat', 'gilet'],
  terno: ['suit', 'blazer', 'tuxedo', 'formal', 'jacket'],
  calca: ['pants', 'trousers', 'jeans', 'slacks', 'cargo'],
  calcas: ['pants', 'trousers', 'jeans', 'slacks'],
  jeans: ['jeans', 'denim', 'pants'],
  short: ['shorts', 'short', 'hotpants'],
  shorts: ['shorts', 'short'],
  saia: ['skirt', 'miniskirt', 'pleated'],
  vestido: ['dress', 'gown', 'robe'],
  armadura: ['armor', 'armour', 'plate', 'tactical', 'cyber'],
  uniforme: ['uniform', 'military', 'tactical', 'suit'],
  bota: ['boot', 'boots', 'combat', 'ankle'],
  botas: ['boots', 'boot', 'combat', 'leather'],
  sapato: ['shoe', 'shoes', 'sneaker', 'loafer', 'heel'],
  sapatos: ['shoes', 'shoe', 'sneakers', 'heels'],
  tenis: ['sneaker', 'sneakers', 'trainer', 'shoe', 'running'],
  salto: ['heel', 'heels', 'pump', 'stiletto'],
  chapeu: ['hat', 'fedora', 'cap', 'beanie', 'beret'],
  bone: ['cap', 'baseball', 'hat'],
  capuz: ['hood', 'hoodie', 'cowl'],
  capacete: ['helmet', 'visor', 'armor'],
  luva: ['glove', 'gloves', 'fingerless', 'gauntlet'],
  luvas: ['gloves', 'glove', 'fingerless', 'gauntlet'],
  oculos: ['glasses', 'sunglasses', 'goggles', 'visor'],
  cinto: ['belt', 'holster', 'strap'],
  mochila: ['backpack', 'bag', 'pack'],
  colar: ['necklace', 'pendant', 'choker', 'chain'],
  brinco: ['earring', 'earrings', 'piercing'],
  barba: ['beard', 'goatee', 'stubble', 'mustache'],
  cabelo: ['hair', 'hairstyle', 'wig'],
  penteado: ['hair', 'hairstyle'],
  longo: ['long', 'flowing', 'wavy', 'straight'],
  curto: ['short', 'pixie', 'crop', 'taper', 'bob'],
  medio: ['medium', 'shoulder', 'bob', 'layered'],
  espetado: ['spiky', 'spike', 'anime', 'punk', 'messy'],
  rabo: ['ponytail', 'pigtail', 'tail'],
  coque: ['bun', 'topknot', 'updo'],
  tranca: ['braid', 'braids', 'braided', 'dread'],
  dreads: ['dread', 'dreads', 'locs', 'braids'],
  franja: ['bangs', 'fringe', 'bob'],
  moicano: ['mohawk', 'punk', 'undercut'],
  ondulado: ['wavy', 'curly', 'waves'],
  cacheado: ['curly', 'afro', 'curls'],
  noir: ['trench', 'coat', 'fedora', 'suit', 'jacket', 'detective', 'leather'],
  detetive: ['trench', 'coat', 'fedora', 'suit', 'shirt', 'pants'],
  cyberpunk: ['cyber', 'tactical', 'leather', 'jacket', 'visor', 'boots', 'punk'],
  tatico: ['tactical', 'combat', 'military', 'cargo', 'boots', 'vest'],
  gotico: ['goth', 'gothic', 'corset', 'leather', 'boots', 'coat'],
  feminino: ['female', 'woman', 'lady', 'girl'],
  masculino: ['male', 'man', 'men', 'boy'],
  couro: ['leather', 'biker', 'jacket', 'boots'],
  esportivo: ['sport', 'athletic', 'sneaker', 'tank', 'shorts', 'hoodie'],
};

function normalizeText(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ');
}

function expandSearchTokens(rawQuery: string): string[] {
  const baseTokens = normalizeText(rawQuery)
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  const expanded = new Set<string>();
  for (const tok of baseTokens) {
    expanded.add(tok);
    const syns = PT_TO_EN_SYNONYMS[tok];
    if (syns) {
      for (const s of syns) expanded.add(s);
    }
  }
  return [...expanded];
}

export function searchMakeHumanCatalog(opts: {
  q?: string;
  slot?: string;
  cc0Only?: boolean;
  limit?: number;
}): { total: number; items: MakeHumanSearchResult[] } {
  const catalog = loadMakeHumanCatalog();
  const slotFilter = opts.slot && opts.slot !== 'all' ? opts.slot : null;
  const cc0Only = Boolean(opts.cc0Only);
  const limit = Math.max(1, Math.min(80, Number(opts.limit || 36)));
  const tokens = expandSearchTokens(opts.q || '');

  const scored: MakeHumanSearchResult[] = [];

  for (const item of catalog) {
    if (cc0Only && item.license !== 'CC0') continue;
    if (slotFilter && item.slot !== slotFilter) continue;

    const titleNorm = normalizeText(item.title);
    const descNorm = normalizeText(item.description);
    const catNorm = normalizeText(`${item.rawCategory} ${item.slot}`);

    let score = item.license === 'CC0' ? 4 : 0;

    if (tokens.length > 0) {
      let matchedAny = false;
      for (const tok of tokens) {
        if (titleNorm === tok) {
          score += 45;
          matchedAny = true;
        } else if (titleNorm.includes(tok)) {
          score += 24;
          matchedAny = true;
        } else if (catNorm.includes(tok)) {
          score += 12;
          matchedAny = true;
        } else if (descNorm.includes(tok)) {
          score += 8;
          matchedAny = true;
        }
      }
      if (!matchedAny) continue;
    } else {
      // Slight boost for items with rich descriptions & real preview thumbnails
      if (item.thumbUrl) score += 6;
      if (item.description.length > 20) score += 3;
    }

    scored.push({
      ...item,
      thumbProxyUrl: `/api/makehuman-assets/thumb/${item.nid}`,
      score,
    });
  }

  scored.sort((a, b) => b.score - a.score || b.nid - a.nid);
  return {
    total: scored.length,
    items: scored.slice(0, limit),
  };
}

export async function fetchAndCacheMakeHumanThumb(
  nid: number
): Promise<{ buffer: Buffer; contentType: string }> {
  const item = getCatalogItemByNid(nid);
  if (!item) throw new Error(`Asset MakeHuman #${nid} não encontrado.`);

  fs.mkdirSync(THUMB_CACHE_DIR, { recursive: true });
  const cacheBin = path.join(THUMB_CACHE_DIR, `${nid}.bin`);
  const cacheMime = path.join(THUMB_CACHE_DIR, `${nid}.mime`);

  if (fs.existsSync(cacheBin) && fs.existsSync(cacheMime)) {
    return {
      buffer: fs.readFileSync(cacheBin),
      contentType: fs.readFileSync(cacheMime, 'utf-8').trim() || 'image/png',
    };
  }

  const candidates = [item.thumbUrl, item.renderUrl].filter(Boolean);
  for (const rawUrl of candidates) {
    try {
      const safeUrl = assertSafeMakeHumanUrl(rawUrl);
      const res = await fetch(safeUrl, { signal: AbortSignal.timeout(9000) });
      if (!res.ok) continue;
      const arr = Buffer.from(await res.arrayBuffer());
      if (arr.byteLength < 64) continue;
      const ct = res.headers.get('content-type') || (rawUrl.endsWith('.jpg') ? 'image/jpeg' : 'image/png');
      fs.writeFileSync(cacheBin, arr);
      fs.writeFileSync(cacheMime, ct);
      return { buffer: arr, contentType: ct };
    } catch {
      // try next URL
    }
  }
  throw new Error(`Miniatura indisponível para asset #${nid}.`);
}

function rgbFloatsToHex(r: number, g: number, b: number): string {
  const toByte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  return (
    '#' +
    [toByte(r), toByte(g), toByte(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  );
}

function buildAssetSourceUrls(item: MakeHumanCatalogItem): MakeHumanAssetSourceUrls {
  return {
    pageUrl: `https://www.makehumancommunity.org/node/${item.nid}`,
    mhcloUrl: item.mhcloUrl || '',
    objUrl: item.objUrl || '',
    mhmatUrl: item.mhmatUrl || '',
    diffuseUrl: item.diffuseUrl || '',
    thumbUrl: item.thumbUrl || '',
    renderUrl: item.renderUrl || '',
  };
}

/**
 * Parses a MakeHuman .mhclo + .obj + optional .mhmat into a compact JSON payload
 * ready for instant client-side barycentric fitting & 53-bone skinning!
 */
export async function fetchAndParseMakeHumanAsset(nid: number): Promise<ParsedMhCloPayload> {
  const item = getCatalogItemByNid(nid);
  if (!item) throw new Error(`Asset MakeHuman #${nid} não encontrado no catálogo.`);

  const sourceUrls = buildAssetSourceUrls(item);
  const assetDir = path.join(ASSET_CACHE_DIR, String(nid));
  const parsedCachePath = path.join(assetDir, 'parsed.json');
  if (fs.existsSync(parsedCachePath)) {
    const cached = JSON.parse(fs.readFileSync(parsedCachePath, 'utf-8')) as ParsedMhCloPayload;
    return {
      ...cached,
      author: cached.author || item.author || 'MakeHuman Community',
      rawCategory: cached.rawCategory || item.rawCategory || item.slot,
      sourceUrls: cached.sourceUrls?.pageUrl ? cached.sourceUrls : sourceUrls,
    };
  }

  fs.mkdirSync(assetDir, { recursive: true });

  const safeMhcloUrl = assertSafeMakeHumanUrl(item.mhcloUrl);
  const safeObjUrl = assertSafeMakeHumanUrl(item.objUrl);

  const [mhcloRes, objRes] = await Promise.all([
    fetch(safeMhcloUrl, { signal: AbortSignal.timeout(15000) }),
    fetch(safeObjUrl, { signal: AbortSignal.timeout(15000) }),
  ]);

  if (!mhcloRes.ok) throw new Error(`Falha ao baixar .mhclo (#${nid}): HTTP ${mhcloRes.status}`);
  if (!objRes.ok) throw new Error(`Falha ao baixar .obj (#${nid}): HTTP ${objRes.status}`);

  const mhcloText = await mhcloRes.text();
  const objText = await objRes.text();

  // Optional .mhmat parsing for diffuse color & texture filename
  let diffuseColorHex = '#8A94A6';
  let diffuseTextureFile = '';
  let hasAlpha = item.slot === 'hair';

  if (item.mhmatUrl) {
    try {
      const safeMatUrl = assertSafeMakeHumanUrl(item.mhmatUrl);
      const matRes = await fetch(safeMatUrl, { signal: AbortSignal.timeout(9000) });
      if (matRes.ok) {
        const matText = await matRes.text();
        for (const rawLine of matText.split('\n')) {
          const line = rawLine.trim();
          if (line.startsWith('diffuseColor')) {
            const p = line.split(/\s+/);
            if (p.length >= 4) {
              diffuseColorHex = rgbFloatsToHex(
                parseFloat(p[1]) || 0.7,
                parseFloat(p[2]) || 0.7,
                parseFloat(p[3]) || 0.7
              );
            }
          } else if (line.startsWith('diffuseTexture')) {
            const texName = line.slice('diffuseTexture'.length).trim();
            if (texName && !texName.includes('..') && !texName.includes('/')) {
              diffuseTextureFile = texName;
            } else if (texName) {
              diffuseTextureFile = path.basename(texName);
            }
          } else if (line.startsWith('alphaToCoverage') && line.includes('true')) {
            hasAlpha = true;
          } else if (line.startsWith('transparent') && line.includes('true')) {
            hasAlpha = true;
          }
        }
      }
    } catch {
      // non-fatal
    }
  }

  // Cache diffuse/alpha texture directly from catalog's exact diffuseUrl (fallback to relative .mhmat path)
  let hasDiffuseTexture = false;
  const candidateTexUrl =
    item.diffuseUrl ||
    (diffuseTextureFile
      ? safeMhcloUrl.slice(0, safeMhcloUrl.lastIndexOf('/') + 1) + encodeURIComponent(diffuseTextureFile)
      : '');

  if (candidateTexUrl) {
    try {
      const texUrl = assertSafeMakeHumanUrl(candidateTexUrl);
      const texRes = await fetch(texUrl, { signal: AbortSignal.timeout(12000) });
      if (texRes.ok) {
        const texBuf = Buffer.from(await texRes.arrayBuffer());
        if (texBuf.byteLength > 128) {
          const ct = texRes.headers.get('content-type') || 'image/png';
          fs.writeFileSync(path.join(assetDir, 'diffuse.bin'), texBuf);
          fs.writeFileSync(path.join(assetDir, 'diffuse.mime'), ct);
          hasDiffuseTexture = true;
        }
      }
    } catch {
      // non-fatal, fallback to solid diffuseColorHex
    }
  }

  // Parse .mhclo header + barycentric vertex bindings + delete_verts
  let xScale: [number, number, number] = [5399, 11998, 0.148];
  let yScale: [number, number, number] = [791, 881, 0.233];
  let zScale: [number, number, number] = [962, 5320, 0.192];
  let zDepth = 50;
  const bindings: number[] = [];
  const deleteVertsSet = new Set<number>();

  let section: 'header' | 'verts' | 'delete_verts' = 'header';
  for (const rawLine of mhcloText.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    if (line.startsWith('verts ')) {
      section = 'verts';
      continue;
    }
    if (line.startsWith('delete_verts')) {
      section = 'delete_verts';
      continue;
    }

    if (section === 'header') {
      const p = line.split(/\s+/);
      if (p[0] === 'x_scale' && p.length >= 4) {
        xScale = [parseInt(p[1], 10), parseInt(p[2], 10), Math.max(0.001, parseFloat(p[3]) * 0.1)];
      } else if (p[0] === 'y_scale' && p.length >= 4) {
        yScale = [parseInt(p[1], 10), parseInt(p[2], 10), Math.max(0.001, parseFloat(p[3]) * 0.1)];
      } else if (p[0] === 'z_scale' && p.length >= 4) {
        zScale = [parseInt(p[1], 10), parseInt(p[2], 10), Math.max(0.001, parseFloat(p[3]) * 0.1)];
      } else if (p[0] === 'z_depth' && p.length >= 2) {
        zDepth = parseInt(p[1], 10) || 50;
      }
    } else if (section === 'verts') {
      const p = line.split(/\s+/);
      if (p.length === 1) {
        const v0 = parseInt(p[0], 10);
        if (Number.isInteger(v0)) {
          bindings.push(v0, v0, v0, 1, 0, 0, 0, 0, 0);
        }
      } else if (p.length >= 9) {
        const v0 = parseInt(p[0], 10);
        const v1 = parseInt(p[1], 10);
        const v2 = parseInt(p[2], 10);
        const w0 = parseFloat(p[3]);
        const w1 = parseFloat(p[4]);
        const w2 = parseFloat(p[5]);
        // Convert MakeHuman decimeter offsets to meters (* 0.1)
        const dx = parseFloat(p[6]) * 0.1;
        const dy = parseFloat(p[7]) * 0.1;
        const dz = parseFloat(p[8]) * 0.1;
        if (Number.isInteger(v0) && Number.isInteger(v1) && Number.isInteger(v2)) {
          bindings.push(
            v0,
            v1,
            v2,
            Math.round(w0 * 10000) / 10000,
            Math.round(w1 * 10000) / 10000,
            Math.round(w2 * 10000) / 10000,
            Math.round(dx * 100000) / 100000,
            Math.round(dy * 100000) / 100000,
            Math.round(dz * 100000) / 100000
          );
        }
      }
    } else if (section === 'delete_verts') {
      const tokens = line.split(/\s+/);
      for (const tok of tokens) {
        if (tok.includes('-')) {
          const [aStr, bStr] = tok.split('-');
          const a = parseInt(aStr, 10);
          const b = parseInt(bStr, 10);
          if (Number.isInteger(a) && Number.isInteger(b) && b >= a && b - a < 20000) {
            for (let v = a; v <= b; v++) deleteVertsSet.add(v);
          }
        } else {
          const v = parseInt(tok, 10);
          if (Number.isInteger(v)) deleteVertsSet.add(v);
        }
      }
    }
  }

  // Parse .obj UVs and faces (splitting at UV seams for clean texture mapping!)
  const rawUvs: Array<[number, number]> = [];
  const faceClothVertIdx: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const pairToRenderIdx = new Map<string, number>();
  const bindingCount = Math.floor(bindings.length / 9);

  for (const rawLine of objText.split('\n')) {
    const line = rawLine.trim();
    if (line.startsWith('vt ')) {
      const p = line.split(/\s+/);
      rawUvs.push([parseFloat(p[1]) || 0, parseFloat(p[2]) || 0]);
    } else if (line.startsWith('f ')) {
      const toks = line.split(/\s+/).slice(1);
      const faceVerts: number[] = [];
      for (const tok of toks) {
        const parts = tok.split('/');
        const viRaw = parseInt(parts[0], 10);
        const vtiRaw = parts[1] ? parseInt(parts[1], 10) : 0;
        const vi = viRaw < 0 ? bindingCount + viRaw : viRaw - 1;
        const vti = vtiRaw < 0 ? rawUvs.length + vtiRaw : vtiRaw - 1;
        if (vi < 0 || vi >= bindingCount) continue;

        const key = `${vi}_${vti}`;
        let rIdx = pairToRenderIdx.get(key);
        if (rIdx === undefined) {
          rIdx = faceClothVertIdx.length;
          pairToRenderIdx.set(key, rIdx);
          faceClothVertIdx.push(vi);
          const uv = vti >= 0 && rawUvs[vti] ? rawUvs[vti] : [0, 0];
          uvs.push(Math.round(uv[0] * 10000) / 10000, Math.round(uv[1] * 10000) / 10000);
        }
        faceVerts.push(rIdx);
      }
      for (let k = 1; k + 1 < faceVerts.length; k++) {
        indices.push(faceVerts[0], faceVerts[k], faceVerts[k + 1]);
      }
    }
  }

  if (bindingCount === 0 || indices.length === 0) {
    throw new Error(`Asset #${nid} (${item.title}) não contém geometria .mhclo válida.`);
  }

  const payload: ParsedMhCloPayload = {
    nid: item.nid,
    title: item.title,
    slot: item.slot,
    rawCategory: item.rawCategory || item.slot,
    author: item.author || 'MakeHuman Community',
    license: item.license,
    sourceUrls,
    zDepth,
    xScale,
    yScale,
    zScale,
    bindings,
    bindingCount,
    faceClothVertIdx,
    uvs,
    indices,
    deleteVerts: [...deleteVertsSet],
    diffuseColorHex,
    hasDiffuseTexture,
    textureProxyUrl: hasDiffuseTexture ? `/api/makehuman-assets/texture/${item.nid}` : null,
    hasAlpha,
  };

  fs.writeFileSync(parsedCachePath, JSON.stringify(payload));
  return payload;
}

export function getCachedMakeHumanTexture(
  nid: number
): { buffer: Buffer; contentType: string } | null {
  const assetDir = path.join(ASSET_CACHE_DIR, String(nid));
  const binPath = path.join(assetDir, 'diffuse.bin');
  const mimePath = path.join(assetDir, 'diffuse.mime');
  if (!fs.existsSync(binPath)) return null;
  return {
    buffer: fs.readFileSync(binPath),
    contentType: fs.existsSync(mimePath) ? fs.readFileSync(mimePath, 'utf-8').trim() : 'image/png',
  };
}

export interface AiMatchedSlotRecommendation {
  slot: MakeHumanAssetSlot;
  label: string;
  description: string;
  suggestedColorHex: string;
  best: MakeHumanSearchResult | null;
  alternatives: MakeHumanSearchResult[];
}

export interface AiWardrobeMatchResponse {
  summary: string;
  recommendations: AiMatchedSlotRecommendation[];
}

const SLOT_LABELS_PT: Record<MakeHumanAssetSlot, string> = {
  hair: 'Cabelo / Penteado',
  top: 'Blusa / Camisa',
  outerwear: 'Casaco / Jaqueta',
  bottom: 'Calça / Saia',
  full_outfit: 'Traje Completo / Vestido',
  footwear: 'Calçado / Botas',
  hat: 'Chapéu / Capuz',
  gloves: 'Luvas',
  facial_hair: 'Barba / Bigode',
  underwear: 'Roupa Íntima',
  accessory: 'Acessório',
};

/**
 * Uses Gemini Vision (gemini-helium via ai.interactions.create) to inspect the character's
 * base reference image (and/or prompt), extract the exact hairstyle, garments, and dominant
 * colors, and rank the closest real MakeHuman Community .mhclo assets per slot!
 */
export async function matchMakeHumanAssetsFromImage(opts: {
  imageBuffer?: Buffer;
  imageMimeType?: string;
  prompt?: string;
  cc0Only?: boolean;
}): Promise<AiWardrobeMatchResponse> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY não configurada no servidor para análise visual de roupas.');
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const schema = {
    type: 'object',
    properties: {
      summary: {
        type: 'string',
        description: 'Resumo curto em português do visual (penteado e roupas) detectado na imagem.',
      },
      gender_hint: {
        type: 'string',
        enum: ['female', 'male', 'unisex'],
      },
      slots: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            slot: {
              type: 'string',
              enum: ['hair', 'top', 'outerwear', 'bottom', 'full_outfit', 'footwear', 'hat', 'gloves', 'accessory'],
            },
            keywords: {
              type: 'array',
              items: { type: 'string' },
              description: '3 to 6 concise English search keywords matching MakeHuman asset names (e.g. trench, coat, jeans, combat, boots, bob, ponytail, dreads, hoodie, tank, leather, jacket).',
            },
            color_hex: {
              type: 'string',
              description: 'Dominant hex color of this garment/hair from the image, e.g. #1E2430',
            },
            description: {
              type: 'string',
              description: 'Short Portuguese description of this piece.',
            },
          },
          required: ['slot', 'keywords', 'color_hex', 'description'],
        },
      },
    },
    required: ['summary', 'gender_hint', 'slots'],
  };

  const textPrompt =
    `Analyze the character's hairstyle, clothing, footwear, and key accessories from the provided image and/or text description.\n` +
    `User extra hint: "${opts.prompt?.trim() || 'Match the exact outfit and hairstyle shown in the reference image.'}"\n` +
    `Rules:\n` +
    `- ALWAYS include a "hair" slot describing the closest hairstyle (unless completely bald).\n` +
    `- If the character wears a one-piece dress/suit/robe/armor, use "full_outfit"; otherwise use "top" + "bottom" (+ "outerwear" if wearing a jacket/coat/hoodie/cape).\n` +
    `- Include "footwear" if wearing shoes/boots/sneakers.\n` +
    `- Only include "hat", "gloves", or "accessory" (glasses, backpack, belt, scarf) if clearly visible.\n` +
    `- Provide sharp English MakeHuman search keywords (e.g. "tank top", "shorts", "jeans", "trench coat", "leather jacket", "combat boots", "sneakers", "short bob", "dreadlocks", "ponytail", "long wavy hair", "spiky hair", "hoodie", "vest").\n` +
    `- Extract the accurate hex color (#RRGGBB) for every piece.`;

  const inputBlocks: Array<Record<string, unknown>> = [];
  if (opts.imageBuffer && opts.imageMimeType) {
    inputBlocks.push({
      type: 'image',
      mime_type: opts.imageMimeType,
      data: opts.imageBuffer.toString('base64'),
    });
  }
  inputBlocks.push({ type: 'text', text: textPrompt });

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: inputBlocks as never,
    system_instruction:
      'You are an expert 3D character wardrobe director mapping concept art outfits and hairstyles to MakeHuman Community 3D clothing/hair catalog keywords. Return valid JSON only.',
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
    store: false,
  });

  const rawText = interaction.output_text?.trim() || '{}';
  const parsed = JSON.parse(rawText) as {
    summary: string;
    gender_hint: 'female' | 'male' | 'unisex';
    slots: Array<{
      slot: MakeHumanAssetSlot;
      keywords: string[];
      color_hex: string;
      description: string;
    }>;
  };

  const genderToken = parsed.gender_hint === 'unisex' ? '' : parsed.gender_hint;
  const recommendations: AiMatchedSlotRecommendation[] = [];

  for (const s of parsed.slots || []) {
    const queryStr = [...(s.keywords || []), genderToken].filter(Boolean).join(' ');
    let res = searchMakeHumanCatalog({
      q: queryStr,
      slot: s.slot,
      cc0Only: opts.cc0Only,
      limit: 6,
    });

    // If strict slot + keyword search had 0 hits, retry without gender hint or across related slots
    if (res.items.length === 0) {
      res = searchMakeHumanCatalog({
        q: (s.keywords || []).join(' '),
        slot: s.slot,
        cc0Only: opts.cc0Only,
        limit: 6,
      });
    }
    if (res.items.length === 0) {
      res = searchMakeHumanCatalog({
        q: '',
        slot: s.slot,
        cc0Only: opts.cc0Only,
        limit: 6,
      });
    }

    const safeHex = /^#[0-9a-fA-F]{6}$/.test(s.color_hex || '') ? s.color_hex : '#2D3442';
    recommendations.push({
      slot: s.slot,
      label: SLOT_LABELS_PT[s.slot] || s.slot,
      description: s.description || '',
      suggestedColorHex: safeHex,
      best: res.items[0] || null,
      alternatives: res.items.slice(1, 6),
    });
  }

  return {
    summary: parsed.summary || 'Combinação de roupas e penteado gerada a partir da referência.',
    recommendations,
  };
}

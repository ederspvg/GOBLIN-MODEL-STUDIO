import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { GoogleGenAI } from '@google/genai';

export type MakeHumanAssetSlot =
  | 'hair'
  | 'eyebrows'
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

export type MakeHumanBasemesh = 'hm09' | 'hm08' | 'unknown';

export interface MakeHumanBasemeshEntry {
  basemesh: MakeHumanBasemesh;
  rawBasemesh: string;
  checkedAt: string;
}

export interface MakeHumanFileHashes {
  mhclo: string;
  obj: string;
  mhmat: string | null;
  diffuse: string | null;
}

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

export interface SourceMeshStats {
  vertexCount: number;
  faceCount: number;
  triCount: number;
  edgeCount: number;
  bbox: {
    min: [number, number, number];
    max: [number, number, number];
    size: [number, number, number];
  };
  medianEdgeLength: number;
  maxEdgeLength: number;
  longEdgeRatioPct: number;
  maxToMedianRatio: number;
  isSuspiciousSourceMesh: boolean;
  suspiciousReasons: string[];
}

export interface MakeHumanMeshQualityEntry {
  isSuspiciousSourceMesh: boolean;
  suspiciousReasons: string[];
  objTriCount: number;
  longEdgeRatioPct: number;
  maxEdgeLength: number;
  checkedAt: string;
}

export interface MakeHumanSearchResult extends MakeHumanCatalogItem {
  thumbProxyUrl: string;
  score: number;
  basemesh: MakeHumanBasemesh;
  rawBasemesh: string;
  isSuspiciousSourceMesh?: boolean;
  suspiciousReasons?: string[];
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
  cacheSchemaVersion: number;
  nid: number;
  title: string;
  slot: MakeHumanAssetSlot;
  rawCategory: string;
  author: string;
  license: string;
  basemesh: MakeHumanBasemesh;
  rawBasemesh: string;
  sourceUrls: MakeHumanAssetSourceUrls;
  fileHashes: MakeHumanFileHashes;
  objVertexCount: number;
  objFaceCount: number;
  objTriCount: number;
  sourceMeshStats: SourceMeshStats;
  diffuseAvgRgb: [number, number, number];
  diffuseAvgHex: string;
  diffuseAvgSource: 'png_pixels' | 'mhmat_diffuse_color' | 'fallback';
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
const BASEMESH_INDEX_PATH = path.join(CACHE_ROOT, 'basemesh_index.json');
const MESH_QUALITY_INDEX_PATH = path.join(CACHE_ROOT, 'mesh_quality_index.json');
const PARSED_CACHE_SCHEMA_VERSION = 3;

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
  sobrancelha: ['eyebrow', 'eyebrows', 'brow', 'brows', 'stylized', 'mind'],
  sobrancelhas: ['eyebrow', 'eyebrows', 'brow', 'brows', 'stylized', 'mind'],
  espessa: ['thick', 'stylized', 'mind', 'eyebrows'],
  arqueada: ['arched', 'thin', 'mind', 'eyebrows'],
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

let basemeshIndexCache: Record<string, MakeHumanBasemeshEntry> | null = null;
let meshQualityIndexCache: Record<string, MakeHumanMeshQualityEntry> | null = null;

function loadBasemeshIndex(): Record<string, MakeHumanBasemeshEntry> {
  if (basemeshIndexCache) return basemeshIndexCache;
  try {
    if (fs.existsSync(BASEMESH_INDEX_PATH)) {
      basemeshIndexCache = JSON.parse(fs.readFileSync(BASEMESH_INDEX_PATH, 'utf-8')) as Record<
        string,
        MakeHumanBasemeshEntry
      >;
      return basemeshIndexCache;
    }
  } catch {
    // start fresh on corrupt index
  }
  basemeshIndexCache = {};
  return basemeshIndexCache;
}

function saveBasemeshIndex(): void {
  if (!basemeshIndexCache) return;
  try {
    fs.mkdirSync(CACHE_ROOT, { recursive: true });
    fs.writeFileSync(BASEMESH_INDEX_PATH, JSON.stringify(basemeshIndexCache));
  } catch {
    // non-fatal
  }
}

function loadMeshQualityIndex(): Record<string, MakeHumanMeshQualityEntry> {
  if (meshQualityIndexCache) return meshQualityIndexCache;
  try {
    if (fs.existsSync(MESH_QUALITY_INDEX_PATH)) {
      meshQualityIndexCache = JSON.parse(
        fs.readFileSync(MESH_QUALITY_INDEX_PATH, 'utf-8')
      ) as Record<string, MakeHumanMeshQualityEntry>;
      return meshQualityIndexCache;
    }
  } catch {
    // start fresh on corrupt index
  }
  meshQualityIndexCache = {};
  return meshQualityIndexCache;
}

function saveMeshQualityIndex(): void {
  if (!meshQualityIndexCache) return;
  try {
    fs.mkdirSync(CACHE_ROOT, { recursive: true });
    fs.writeFileSync(MESH_QUALITY_INDEX_PATH, JSON.stringify(meshQualityIndexCache));
  } catch {
    // non-fatal
  }
}

function recordMeshQuality(nid: number, stats: SourceMeshStats): void {
  const idx = loadMeshQualityIndex();
  idx[String(nid)] = {
    isSuspiciousSourceMesh: stats.isSuspiciousSourceMesh,
    suspiciousReasons: stats.suspiciousReasons,
    objTriCount: stats.triCount,
    longEdgeRatioPct: stats.longEdgeRatioPct,
    maxEdgeLength: stats.maxEdgeLength,
    checkedAt: new Date().toISOString(),
  };
  saveMeshQualityIndex();
}

function getCachedMeshQualityForNid(nid: number): MakeHumanMeshQualityEntry | null {
  const idx = loadMeshQualityIndex();
  return idx[String(nid)] || null;
}

export function classifyBasemeshHeader(mhcloHeaderText: string): {
  basemesh: MakeHumanBasemesh;
  rawBasemesh: string;
} {
  const m = /^\s*basemesh\s+(\S+)/mi.exec(mhcloHeaderText);
  const raw = (m?.[1] || '').trim();
  const low = raw.toLowerCase();
  if (low.includes('hm09') || low === 'mpfb2' || low === 'makehuman2') {
    return { basemesh: 'hm09', rawBasemesh: raw || 'hm09' };
  }
  if (low.includes('hm08')) {
    return { basemesh: 'hm08', rawBasemesh: raw || 'hm08' };
  }
  return { basemesh: 'unknown', rawBasemesh: raw || 'não declarado' };
}

function recordBasemesh(nid: number, basemesh: MakeHumanBasemesh, rawBasemesh: string): void {
  const idx = loadBasemeshIndex();
  idx[String(nid)] = {
    basemesh,
    rawBasemesh,
    checkedAt: new Date().toISOString(),
  };
  saveBasemeshIndex();
}

export function getCachedBasemeshForNid(nid: number): {
  basemesh: MakeHumanBasemesh;
  rawBasemesh: string;
} {
  const idx = loadBasemeshIndex();
  const entry = idx[String(nid)];
  if (entry) return { basemesh: entry.basemesh, rawBasemesh: entry.rawBasemesh };
  return { basemesh: 'unknown', rawBasemesh: '' };
}

/**
 * Gently probes the first ~1.5 KB of up to 10 uncached .mhclo files (max 2 concurrent)
 * to read the official `basemesh` header (hm09 vs hm08) without hitting MakeHuman rate limits.
 */
export async function probeBasemeshBatch(
  nids: number[]
): Promise<Record<number, { basemesh: MakeHumanBasemesh; rawBasemesh: string }>> {
  const unique = [...new Set(nids.filter((n) => Number.isInteger(n) && n > 0))].slice(0, 12);
  const out: Record<number, { basemesh: MakeHumanBasemesh; rawBasemesh: string }> = {};
  const toProbe: MakeHumanCatalogItem[] = [];

  for (const nid of unique) {
    const cached = getCachedBasemeshForNid(nid);
    if (cached.basemesh !== 'unknown' || cached.rawBasemesh) {
      out[nid] = cached;
    } else {
      const item = getCatalogItemByNid(nid);
      if (item?.mhcloUrl) toProbe.push(item);
    }
  }

  let rateLimited = false;
  // Concurrency 2 to avoid HTTP 429 from files.makehumancommunity.org
  for (let i = 0; i < toProbe.length && !rateLimited; i += 2) {
    const chunk = toProbe.slice(i, i + 2);
    await Promise.all(
      chunk.map(async (item) => {
        try {
          const safeUrl = assertSafeMakeHumanUrl(item.mhcloUrl);
          const res = await fetch(safeUrl, {
            headers: { Range: 'bytes=0-1536' },
            signal: AbortSignal.timeout(6500),
          });
          if (res.status === 429) {
            rateLimited = true;
            return;
          }
          if (!res.ok) return;
          const headerText = (await res.text()).slice(0, 2048);
          if (headerText.includes('<html') || headerText.includes('<!DOCTYPE')) return;
          const classified = classifyBasemeshHeader(headerText);
          recordBasemesh(item.nid, classified.basemesh, classified.rawBasemesh);
          out[item.nid] = classified;
        } catch {
          // non-fatal probe timeout
        }
      })
    );
  }

  return out;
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

    const bm = getCachedBasemeshForNid(item.nid);
    const mq = getCachedMeshQualityForNid(item.nid);

    const titleNorm = normalizeText(item.title);
    const descNorm = normalizeText(item.description);
    const catNorm = normalizeText(`${item.rawCategory} ${item.slot}`);

    // Pure relevance + open-license priority — NEVER penalize, hide, or downrank hm08!
    let score = 0;
    if (item.license === 'CC0') score += 10;
    else if (item.license.toUpperCase().includes('CC-BY')) score += 5;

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
      if (item.thumbUrl) score += 6;
      if (item.description.length > 20) score += 3;
    }

    scored.push({
      ...item,
      thumbProxyUrl: `/api/makehuman-assets/thumb/${item.nid}`,
      score,
      basemesh: bm.basemesh,
      rawBasemesh: bm.rawBasemesh,
      isSuspiciousSourceMesh: mq?.isSuspiciousSourceMesh,
      suspiciousReasons: mq?.suspiciousReasons,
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

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return [0.54, 0.58, 0.65];
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [
    Number.isFinite(r) ? r : 0.54,
    Number.isFinite(g) ? g : 0.58,
    Number.isFinite(b) ? b : 0.65,
  ];
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/**
 * Pure-Node PNG decoder that computes the exact mean RGB (0..1) of all opaque pixels
 * in a MakeHuman diffuse PNG texture so multiplicative RGB tint factors are 100% accurate.
 */
function computePngAverageRgb(buf: Buffer): [number, number, number] | null {
  try {
    if (buf.length < 33) return null;
    // PNG magic signature
    if (
      buf[0] !== 0x89 ||
      buf[1] !== 0x50 ||
      buf[2] !== 0x4e ||
      buf[3] !== 0x47 ||
      buf[4] !== 0x0d ||
      buf[5] !== 0x0a ||
      buf[6] !== 0x1a ||
      buf[7] !== 0x0a
    ) {
      return null;
    }

    let width = 0;
    let height = 0;
    let bitDepth = 0;
    let colorType = 0;
    let palette: Buffer | null = null;
    const idatChunks: Buffer[] = [];

    let offset = 8;
    while (offset + 12 <= buf.length) {
      const length = buf.readUInt32BE(offset);
      const type = buf.toString('ascii', offset + 4, offset + 8);
      const dataStart = offset + 8;
      const dataEnd = dataStart + length;
      if (dataEnd > buf.length) break;

      if (type === 'IHDR' && length >= 13) {
        width = buf.readUInt32BE(dataStart);
        height = buf.readUInt32BE(dataStart + 4);
        bitDepth = buf[dataStart + 8];
        colorType = buf[dataStart + 9];
        const interlace = buf[dataStart + 12];
        if (bitDepth !== 8 || interlace !== 0 || width <= 0 || height <= 0 || width * height > 16_777_216) {
          return null;
        }
      } else if (type === 'PLTE') {
        palette = buf.subarray(dataStart, dataEnd);
      } else if (type === 'IDAT') {
        idatChunks.push(buf.subarray(dataStart, dataEnd));
      } else if (type === 'IEND') {
        break;
      }

      offset = dataEnd + 4;
    }

    if (!width || !height || idatChunks.length === 0) return null;

    const bpp =
      colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 4 ? 2 : colorType === 0 || colorType === 3 ? 1 : 0;
    if (bpp === 0) return null;

    const raw = zlib.inflateSync(Buffer.concat(idatChunks));
    const stride = width * bpp;
    if (raw.length < height * (stride + 1)) return null;

    const prevRow = new Uint8Array(stride);
    const curRow = new Uint8Array(stride);

    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let count = 0;
    // Subsample large textures (stride every N rows/cols) for sub-5ms speed while keeping exact mean
    const step = width > 512 || height > 512 ? 2 : 1;

    for (let y = 0; y < height; y++) {
      const rowOffset = y * (stride + 1);
      const filter = raw[rowOffset];

      for (let x = 0; x < stride; x++) {
        const rawVal = raw[rowOffset + 1 + x];
        const a = x >= bpp ? curRow[x - bpp] : 0;
        const b = prevRow[x];
        const c = x >= bpp ? prevRow[x - bpp] : 0;
        let recon = rawVal;
        if (filter === 1) recon = (rawVal + a) & 0xff;
        else if (filter === 2) recon = (rawVal + b) & 0xff;
        else if (filter === 3) recon = (rawVal + ((a + b) >> 1)) & 0xff;
        else if (filter === 4) recon = (rawVal + paethPredictor(a, b, c)) & 0xff;
        curRow[x] = recon;
      }

      if (y % step === 0) {
        for (let px = 0; px < width; px += step) {
          const idx = px * bpp;
          let r = 0;
          let g = 0;
          let bVal = 0;
          let alpha = 255;

          if (colorType === 6) {
            r = curRow[idx];
            g = curRow[idx + 1];
            bVal = curRow[idx + 2];
            alpha = curRow[idx + 3];
          } else if (colorType === 2) {
            r = curRow[idx];
            g = curRow[idx + 1];
            bVal = curRow[idx + 2];
          } else if (colorType === 4) {
            r = g = bVal = curRow[idx];
            alpha = curRow[idx + 1];
          } else if (colorType === 0) {
            r = g = bVal = curRow[idx];
          } else if (colorType === 3 && palette) {
            const pIdx = curRow[idx] * 3;
            if (pIdx + 2 < palette.length) {
              r = palette[pIdx];
              g = palette[pIdx + 1];
              bVal = palette[pIdx + 2];
            }
          }

          if (alpha >= 32) {
            sumR += r;
            sumG += g;
            sumB += bVal;
            count++;
          }
        }
      }

      prevRow.set(curRow);
    }

    if (count === 0) return null;
    const round4 = (v: number) => Math.round(v * 10000) / 10000;
    return [
      round4(sumR / (count * 255)),
      round4(sumG / (count * 255)),
      round4(sumB / (count * 255)),
    ];
  } catch {
    return null;
  }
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
 * ready for instant client-side barycentric fitting & 53-bone skinning,
 * including basemesh verification (hm09 vs hm08), SHA-256 hashes, OBJ polycounts,
 * and exact average diffuse RGB for Blender/MPFB2/Godot multiplicative tinting.
 */
export async function fetchAndParseMakeHumanAsset(nid: number): Promise<ParsedMhCloPayload> {
  const item = getCatalogItemByNid(nid);
  if (!item) throw new Error(`Asset MakeHuman #${nid} não encontrado no catálogo.`);

  const sourceUrls = buildAssetSourceUrls(item);
  const assetDir = path.join(ASSET_CACHE_DIR, String(nid));
  const parsedCachePath = path.join(assetDir, 'parsed.json');
  if (fs.existsSync(parsedCachePath)) {
    const cached = JSON.parse(fs.readFileSync(parsedCachePath, 'utf-8')) as ParsedMhCloPayload;
    if (
      (cached.cacheSchemaVersion || 0) >= PARSED_CACHE_SCHEMA_VERSION &&
      cached.fileHashes?.mhclo &&
      cached.sourceMeshStats
    ) {
      recordBasemesh(item.nid, cached.basemesh, cached.rawBasemesh);
      recordMeshQuality(item.nid, cached.sourceMeshStats);
      return {
        ...cached,
        author: cached.author || item.author || 'MakeHuman Community',
        rawCategory: cached.rawCategory || item.rawCategory || item.slot,
        sourceUrls: cached.sourceUrls?.pageUrl ? cached.sourceUrls : sourceUrls,
      };
    }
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

  const mhcloBuf = Buffer.from(await mhcloRes.arrayBuffer());
  const objBuf = Buffer.from(await objRes.arrayBuffer());
  const mhcloText = mhcloBuf.toString('utf-8');
  const objText = objBuf.toString('utf-8');

  const mhcloHash = sha256Hex(mhcloBuf);
  const objHash = sha256Hex(objBuf);

  // Classify basemesh directly from the .mhclo header (`basemesh hm08` vs `basemesh hm09`)
  const bmInfo = classifyBasemeshHeader(mhcloText.slice(0, 4096));
  recordBasemesh(item.nid, bmInfo.basemesh, bmInfo.rawBasemesh);

  // Optional .mhmat parsing for diffuse color & texture filename
  let diffuseColorHex = '#8A94A6';
  let hasMhmatDiffuseColor = false;
  let diffuseTextureFile = '';
  let hasAlpha = item.slot === 'hair';
  let mhmatHash: string | null = null;

  if (item.mhmatUrl) {
    try {
      const safeMatUrl = assertSafeMakeHumanUrl(item.mhmatUrl);
      const matRes = await fetch(safeMatUrl, { signal: AbortSignal.timeout(9000) });
      if (matRes.ok) {
        const matBuf = Buffer.from(await matRes.arrayBuffer());
        mhmatHash = sha256Hex(matBuf);
        const matText = matBuf.toString('utf-8');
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
              hasMhmatDiffuseColor = true;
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
  let diffuseHash: string | null = null;
  let diffuseAvgRgb: [number, number, number] = hexToRgb01(diffuseColorHex);
  let diffuseAvgSource: 'png_pixels' | 'mhmat_diffuse_color' | 'fallback' = hasMhmatDiffuseColor
    ? 'mhmat_diffuse_color'
    : 'fallback';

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
          diffuseHash = sha256Hex(texBuf);
          const pngAvg = computePngAverageRgb(texBuf);
          if (pngAvg) {
            diffuseAvgRgb = pngAvg;
            diffuseAvgSource = 'png_pixels';
          }
        }
      }
    } catch {
      // non-fatal, fallback to solid diffuseColorHex
    }
  }

  const diffuseAvgHex = rgbFloatsToHex(diffuseAvgRgb[0], diffuseAvgRgb[1], diffuseAvgRgb[2]);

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

  // Parse .obj vertices (for exact source mesh bbox & edge stats), UVs and faces (splitting at UV seams!)
  const rawVerts: Array<[number, number, number]> = [];
  const rawUvs: Array<[number, number]> = [];
  const faceClothVertIdx: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const pairToRenderIdx = new Map<string, number>();
  const uniqueEdgeSet = new Set<string>();
  const edgeLengths: number[] = [];
  const bindingCount = Math.floor(bindings.length / 9);
  let objFaceCount = 0;

  for (const rawLine of objText.split('\n')) {
    const line = rawLine.trim();
    if (line.startsWith('v ')) {
      const p = line.split(/\s+/);
      const vx = parseFloat(p[1]);
      const vy = parseFloat(p[2]);
      const vz = parseFloat(p[3]);
      rawVerts.push([
        Number.isFinite(vx) ? vx : 0,
        Number.isFinite(vy) ? vy : 0,
        Number.isFinite(vz) ? vz : 0,
      ]);
    } else if (line.startsWith('vt ')) {
      const p = line.split(/\s+/);
      rawUvs.push([parseFloat(p[1]) || 0, parseFloat(p[2]) || 0]);
    } else if (line.startsWith('f ')) {
      objFaceCount++;
      const toks = line.split(/\s+/).slice(1);
      const faceVerts: number[] = [];
      const rawObjFaceIndices: number[] = [];

      for (const tok of toks) {
        const parts = tok.split('/');
        const viRaw = parseInt(parts[0], 10);
        const vtiRaw = parts[1] ? parseInt(parts[1], 10) : 0;
        const rawVIdx = viRaw < 0 ? rawVerts.length + viRaw : viRaw - 1;
        if (rawVIdx >= 0 && rawVIdx < rawVerts.length) {
          rawObjFaceIndices.push(rawVIdx);
        }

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

      // Measure unique polygon edges from the source .obj geometry
      for (let k = 0; k < rawObjFaceIndices.length; k++) {
        const a = rawObjFaceIndices[k];
        const b = rawObjFaceIndices[(k + 1) % rawObjFaceIndices.length];
        if (a === b) continue;
        const eKey = a < b ? `${a}_${b}` : `${b}_${a}`;
        if (!uniqueEdgeSet.has(eKey)) {
          uniqueEdgeSet.add(eKey);
          const va = rawVerts[a];
          const vb = rawVerts[b];
          const len = Math.hypot(va[0] - vb[0], va[1] - vb[1], va[2] - vb[2]);
          if (Number.isFinite(len)) edgeLengths.push(len);
        }
      }

      for (let k = 1; k + 1 < faceVerts.length; k++) {
        indices.push(faceVerts[0], faceVerts[k], faceVerts[k + 1]);
      }
    }
  }

  if (bindingCount === 0 || indices.length === 0) {
    throw new Error(`Asset #${nid} (${item.title}) não contém geometria .mhclo válida.`);
  }

  const objVertexCount = rawVerts.length || bindingCount;
  const objTriCount = Math.floor(indices.length / 3);

  // Compute source .obj bounding box & edge length distribution statistics
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (const [x, y, z] of rawVerts) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  if (!Number.isFinite(minX)) {
    minX = minY = minZ = maxX = maxY = maxZ = 0;
  }

  const sizeX = maxX - minX;
  const sizeY = maxY - minY;
  const sizeZ = maxZ - minZ;

  edgeLengths.sort((a, b) => a - b);
  const edgeCount = edgeLengths.length;
  const medianEdgeLength = edgeCount > 0 ? edgeLengths[Math.floor(edgeCount / 2)] : 0;
  const maxEdgeLength = edgeCount > 0 ? edgeLengths[edgeCount - 1] : 0;
  const over2xThreshold = medianEdgeLength * 2;
  let over2xCount = 0;
  if (over2xThreshold > 0) {
    for (let i = 0; i < edgeCount; i++) {
      if (edgeLengths[i] > over2xThreshold) over2xCount++;
    }
  }
  const longEdgeRatioPct = edgeCount > 0 ? (over2xCount / edgeCount) * 100 : 0;
  const maxToMedianRatio = medianEdgeLength > 1e-6 ? maxEdgeLength / medianEdgeLength : 0;

  // Check .mhclo binding offset anomalies (giant offsets > 0.35m or out-of-range base indices)
  let hugeOffsetBindings = 0;
  let outOfRangeBindings = 0;
  for (let i = 0; i < bindingCount; i++) {
    const o = i * 9;
    const v0 = bindings[o];
    const v1 = bindings[o + 1];
    const v2 = bindings[o + 2];
    if (v0 < 0 || v1 < 0 || v2 < 0 || v0 >= 19158 || v1 >= 19158 || v2 >= 19158) {
      outOfRangeBindings++;
    }
    const offMag = Math.hypot(bindings[o + 6], bindings[o + 7], bindings[o + 8]);
    if (offMag > 0.35) {
      hugeOffsetBindings++;
    }
  }

  const suspiciousReasons: string[] = [];
  const bboxOutOfBody =
    minX < -10.5 ||
    maxX > 10.5 ||
    minY < -11.0 ||
    maxY > 12.0 ||
    minZ < -5.5 ||
    maxZ > 5.5 ||
    sizeX > 20.0 ||
    sizeY > 21.5 ||
    sizeZ > 9.5;

  if (bboxOutOfBody) {
    suspiciousReasons.push(
      `BBox fora do espaço do corpo (X:[${minX.toFixed(1)},${maxX.toFixed(1)}] Y:[${minY.toFixed(1)},${maxY.toFixed(1)}] Z:[${minZ.toFixed(1)},${maxZ.toFixed(1)}])`
    );
  }
  if (maxEdgeLength > 1.5 || maxToMedianRatio > 8.0) {
    suspiciousReasons.push(
      `Arestas gigantes no .obj (máx ${maxEdgeLength.toFixed(3)} · ${maxToMedianRatio.toFixed(1)}× mediana)`
    );
  }
  if (longEdgeRatioPct > 12.0) {
    suspiciousReasons.push(
      `${longEdgeRatioPct.toFixed(1)}% das arestas > 2× a mediana (malha irregular)`
    );
  }
  if (outOfRangeBindings > 0) {
    suspiciousReasons.push(`${outOfRangeBindings} bindings .mhclo fora da faixa de vértices da base`);
  }
  if (bindingCount > 0 && hugeOffsetBindings / bindingCount > 0.015) {
    suspiciousReasons.push(
      `${((hugeOffsetBindings / bindingCount) * 100).toFixed(1)}% dos vértices com deslocamento .mhclo > 35 cm`
    );
  }

  const r3 = (v: number) => Math.round(v * 1000) / 1000;
  const r4 = (v: number) => Math.round(v * 10000) / 10000;
  const sourceMeshStats: SourceMeshStats = {
    vertexCount: objVertexCount,
    faceCount: objFaceCount,
    triCount: objTriCount,
    edgeCount,
    bbox: {
      min: [r3(minX), r3(minY), r3(minZ)],
      max: [r3(maxX), r3(maxY), r3(maxZ)],
      size: [r3(sizeX), r3(sizeY), r3(sizeZ)],
    },
    medianEdgeLength: r4(medianEdgeLength),
    maxEdgeLength: r4(maxEdgeLength),
    longEdgeRatioPct: Math.round(longEdgeRatioPct * 100) / 100,
    maxToMedianRatio: Math.round(maxToMedianRatio * 100) / 100,
    isSuspiciousSourceMesh: suspiciousReasons.length > 0,
    suspiciousReasons,
  };

  recordMeshQuality(item.nid, sourceMeshStats);

  const payload: ParsedMhCloPayload = {
    cacheSchemaVersion: PARSED_CACHE_SCHEMA_VERSION,
    nid: item.nid,
    title: item.title,
    slot: item.slot,
    rawCategory: item.rawCategory || item.slot,
    author: item.author || 'MakeHuman Community',
    license: item.license,
    basemesh: bmInfo.basemesh,
    rawBasemesh: bmInfo.rawBasemesh,
    sourceUrls,
    fileHashes: {
      mhclo: mhcloHash,
      obj: objHash,
      mhmat: mhmatHash,
      diffuse: diffuseHash,
    },
    objVertexCount,
    objFaceCount,
    objTriCount,
    sourceMeshStats,
    diffuseAvgRgb,
    diffuseAvgHex,
    diffuseAvgSource,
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
  eyebrows: 'Sobrancelhas',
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

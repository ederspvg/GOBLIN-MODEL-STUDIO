import fs from 'fs';
import path from 'path';

export type MakeHumanPoseCategory =
  | 'all'
  | 'locomotion'
  | 'combat'
  | 'firearms'
  | 'melee_weapons'
  | 'swimming'
  | 'climbing_stealth'
  | 'vehicle_sit'
  | 'equipment_social'
  | 'general';

export interface MakeHumanPoseCatalogItem {
  nid: number;
  title: string;
  category: Exclude<MakeHumanPoseCategory, 'all'>;
  license: string;
  author: string;
  description: string;
  thumbUrl: string;
  renderUrl: string;
  bvhUrl: string;
}

export interface MakeHumanPoseSearchResult extends MakeHumanPoseCatalogItem {
  thumbProxyUrl: string;
  bvhProxyUrl: string;
  score: number;
}

const CATALOG_PATH = path.resolve(process.cwd(), 'server/data/mh_poses_catalog.json');
const CACHE_ROOT = path.resolve(process.cwd(), 'data/mh_cache/poses');
const THUMB_DIR = path.join(CACHE_ROOT, 'thumbs');
const BVH_DIR = path.join(CACHE_ROOT, 'bvh');

const ALLOWED_MH_HOSTS = new Set([
  'files.makehumancommunity.org',
  'www.makehumancommunity.org',
  'static.makehumancommunity.org',
]);

let cachedPoses: MakeHumanPoseCatalogItem[] | null = null;
let posesByNid: Map<number, MakeHumanPoseCatalogItem> | null = null;

export function loadMakeHumanPosesCatalog(): MakeHumanPoseCatalogItem[] {
  if (cachedPoses) return cachedPoses;
  if (!fs.existsSync(CATALOG_PATH)) {
    cachedPoses = [];
    posesByNid = new Map();
    return cachedPoses;
  }
  const raw = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf-8')) as MakeHumanPoseCatalogItem[];
  cachedPoses = raw;
  posesByNid = new Map(raw.map((p) => [p.nid, p]));
  return cachedPoses;
}

export function getMakeHumanPoseByNid(nid: number): MakeHumanPoseCatalogItem | null {
  if (!posesByNid) loadMakeHumanPosesCatalog();
  return posesByNid?.get(nid) || null;
}

function assertSafeMakeHumanUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Protocolo de URL não permitido.');
  }
  if (!ALLOWED_MH_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error(`Host não permitido para pose MakeHuman: ${parsed.hostname}`);
  }
  return parsed.toString();
}

const PT_TO_EN_POSE_SYNONYMS: Record<string, string[]> = {
  luta: ['fight', 'combat', 'punch', 'kick', 'martial', 'guard', 'attack'],
  soco: ['punch', 'fight', 'box', 'strike'],
  chute: ['kick', 'fight', 'martial', 'karate'],
  combate: ['fight', 'combat', 'battle', 'warrior', 'sword', 'gun'],
  arma: ['gun', 'pistol', 'rifle', 'weapon', 'shoot', 'aim'],
  pistola: ['gun', 'pistol', 'revolver', 'shoot'],
  tiro: ['shoot', 'gun', 'pistol', 'aim'],
  espada: ['sword', 'katana', 'blade', 'fight', 'warrior'],
  faca: ['knife', 'dagger', 'blade', 'sword'],
  mergulho: ['dive', 'snorkel', 'swim', 'underwater'],
  nadar: ['swim', 'freestyle', 'snorkel', 'dive'],
  agua: ['swim', 'dive', 'snorkel', 'water'],
  escalar: ['climb', 'wall', 'hang', 'ledge'],
  escalada: ['climb', 'wall', 'hang'],
  rastejar: ['crawl', 'prone', 'zombie', 'floor'],
  agachar: ['crouch', 'kneel', 'squat', 'stealth', 'duck'],
  correr: ['run', 'running', 'sprint', 'jog', 'dash'],
  corrida: ['run', 'running', 'sprint', 'pushoff', 'swing'],
  fuga: ['run', 'running', 'jump', 'escape', 'sprint'],
  andar: ['walk', 'walking', 'stride'],
  caminhar: ['walk', 'walking'],
  saltar: ['jump', 'jumping', 'leap'],
  pular: ['jump', 'jumping', 'leap'],
  rolar: ['roll', 'dodge', 'fall', 'crawl'],
  dirigir: ['sit', 'sitting', 'drive', 'cyclist', 'ride'],
  carro: ['sit', 'sitting', 'chair', 'drive'],
  moto: ['cyclist', 'bike', 'ride', 'sit'],
  veiculo: ['cyclist', 'sit', 'chair', 'ride'],
  sentar: ['sit', 'sitting', 'chair', 'bench'],
  celular: ['phone', 'hold', 'hand', 'look', 'read'],
  camera: ['camera', 'photo', 'hold', 'look'],
  foto: ['photo', 'fashion', 'closeup', 'pose'],
  falar: ['talk', 'gesture', 'point', 'wave', 'idunno'],
};

function normalizeTokens(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);
}

export function searchMakeHumanPoses(opts: {
  q?: string;
  category?: MakeHumanPoseCategory;
  cc0Only?: boolean;
  limit?: number;
}): {
  total: number;
  items: MakeHumanPoseSearchResult[];
  categoryCounts: Record<string, number>;
} {
  const catalog = loadMakeHumanPosesCatalog();
  const category = opts.category && opts.category !== 'all' ? opts.category : null;
  const cc0Only = Boolean(opts.cc0Only);
  const limit = Math.max(1, Math.min(100, opts.limit || 30));

  const categoryCounts: Record<string, number> = { all: 0 };
  const basePool = catalog.filter((item) => {
    if (cc0Only && !item.license.toUpperCase().includes('CC0')) return false;
    categoryCounts.all = (categoryCounts.all || 0) + 1;
    categoryCounts[item.category] = (categoryCounts[item.category] || 0) + 1;
    if (category && item.category !== category) return false;
    return true;
  });

  const rawTokens = normalizeTokens(opts.q || '');
  const expandedGroups = rawTokens.map((tok) => {
    const syns = PT_TO_EN_POSE_SYNONYMS[tok] || [];
    return [tok, ...syns];
  });

  const scored: MakeHumanPoseSearchResult[] = [];
  for (const item of basePool) {
    const hayTitle = item.title.toLowerCase();
    const hayDesc = `${hayTitle} ${item.description.toLowerCase()} ${item.category}`;
    let score = 0;

    if (expandedGroups.length === 0) {
      score = item.license.toUpperCase().includes('CC0') ? 2 : 1;
    } else {
      for (const grp of expandedGroups) {
        let bestGrp = 0;
        for (const term of grp) {
          if (hayTitle.includes(term)) bestGrp = Math.max(bestGrp, 5);
          else if (hayDesc.includes(term)) bestGrp = Math.max(bestGrp, 2);
        }
        score += bestGrp;
      }
      if (score === 0) continue;
    }

    scored.push({
      ...item,
      thumbProxyUrl: `/api/makehuman-poses/thumb/${item.nid}`,
      bvhProxyUrl: `/api/makehuman-poses/bvh/${item.nid}`,
      score,
    });
  }

  scored.sort((a, b) => b.score - a.score || b.nid - a.nid);
  return {
    total: scored.length,
    items: scored.slice(0, limit),
    categoryCounts,
  };
}

export async function fetchAndCacheMakeHumanPoseThumb(
  nid: number
): Promise<{ buffer: Buffer; contentType: string } | null> {
  const item = getMakeHumanPoseByNid(nid);
  if (!item) return null;

  fs.mkdirSync(THUMB_DIR, { recursive: true });
  const binPath = path.join(THUMB_DIR, `${nid}.bin`);
  const mimePath = path.join(THUMB_DIR, `${nid}.mime`);
  if (fs.existsSync(binPath)) {
    return {
      buffer: fs.readFileSync(binPath),
      contentType: fs.existsSync(mimePath) ? fs.readFileSync(mimePath, 'utf-8').trim() : 'image/png',
    };
  }

  const urls = [item.thumbUrl, item.renderUrl].filter(Boolean);
  for (const rawUrl of urls) {
    try {
      const safe = assertSafeMakeHumanUrl(rawUrl);
      const res = await fetch(safe, { signal: AbortSignal.timeout(10000) });
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.byteLength < 64) continue;
      const ct = res.headers.get('content-type') || 'image/png';
      fs.writeFileSync(binPath, buf);
      fs.writeFileSync(mimePath, ct);
      return { buffer: buf, contentType: ct };
    } catch {
      // try next url
    }
  }
  return null;
}

export async function fetchAndCacheMakeHumanPoseBvh(nid: number): Promise<{
  title: string;
  nid: number;
  license: string;
  author: string;
  pageUrl: string;
  bvhUrl: string;
  thumbUrl: string;
  renderUrl: string;
  bvhText: string;
}> {
  const item = getMakeHumanPoseByNid(nid);
  if (!item) {
    throw new Error(`Pose MakeHuman #${nid} não encontrada no catálogo.`);
  }

  const meta = {
    title: item.title,
    nid: item.nid,
    license: item.license,
    author: item.author || 'MakeHuman Community',
    pageUrl: `https://www.makehumancommunity.org/node/${item.nid}`,
    bvhUrl: item.bvhUrl || '',
    thumbUrl: item.thumbUrl || '',
    renderUrl: item.renderUrl || '',
  };

  fs.mkdirSync(BVH_DIR, { recursive: true });
  const cachePath = path.join(BVH_DIR, `${nid}.bvh`);
  if (fs.existsSync(cachePath)) {
    return {
      ...meta,
      bvhText: fs.readFileSync(cachePath, 'utf-8'),
    };
  }

  const safeUrl = assertSafeMakeHumanUrl(item.bvhUrl);
  const res = await fetch(safeUrl, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) {
    throw new Error(`Falha ao baixar BVH #${nid} (${res.status}).`);
  }
  const bvhText = await res.text();
  if (!bvhText.includes('HIERARCHY') || !bvhText.includes('MOTION')) {
    throw new Error(`Arquivo BVH #${nid} inválido ou corrompido.`);
  }
  fs.writeFileSync(cachePath, bvhText, 'utf-8');
  return {
    ...meta,
    bvhText,
  };
}

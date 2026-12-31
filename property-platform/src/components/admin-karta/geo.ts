/**
 * Помощни сметки и заявки за админската карта: разстояния, кадастър
 * (АГКК INSPIRE) и OpenStreetMap (Overpass) за тока и къщите.
 *
 * Всичко се тегли от браузъра на админа и нищо не се записва в базата.
 */

export type LatLng = { lat: number; lng: number };

/** Разстояние в метри (хаверсинус). */
export function razstoyanie(a: LatLng, b: LatLng) {
  const R = 6371000;
  const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r;
  const dLng = (b.lng - a.lng) * r;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function metri(m: number) {
  if (m < 1000) return `~${Math.round(m / 5) * 5} м`;
  return `~${(m / 1000).toLocaleString("bg-BG", { maximumFractionDigits: 1 })} км`;
}

// ---------------------------------------------------------------------------
// Кадастър
// ---------------------------------------------------------------------------

const INSPIRE =
  "https://inspire.cadastre.bg/arcgis/rest/services/Cadastral_Parcel/MapServer/0/query";

export const ID_RE = /^\d{5}\.\d{1,4}\.\d{1,4}(\.\d{1,4}){0,2}$/;

/** Браузърът може ли да пита кадастъра направо (CORS). Помни се за сесията. */
let napravo: boolean | null = null;

async function pitaiKadastara(params: URLSearchParams, zaNas: string) {
  if (napravo !== false) {
    try {
      const r = await fetch(`${INSPIRE}?${params}`, { signal: AbortSignal.timeout(12000) });
      if (r.ok) {
        const j = await r.json();
        if (j && Array.isArray(j.features)) {
          napravo = true;
          return j as GeoJSON.FeatureCollection;
        }
      }
    } catch {
      // CORS или грешка: ще опитаме през нашия сървър
    }
    if (napravo === null) napravo = false;
  }
  const r = await fetch(`/api/admin/kadastar?${zaNas}`);
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? `Кадастърът върна ${r.status}`);
  }
  return (await r.json()) as GeoJSON.FeatureCollection;
}

const OSNOVNI = {
  outFields: "nationalcadastralref,areavalue",
  returnGeometry: "true",
  outSR: "4326",
  f: "geojson",
};

export function parceliVPravoagalnik(w: number, s: number, e: number, n: number) {
  const bbox = [w, s, e, n].map((x) => x.toFixed(6)).join(",");
  const p = new URLSearchParams({
    ...OSNOVNI,
    geometry: bbox,
    geometryType: "esriGeometryEnvelope",
    inSR: "4326",
    spatialRel: "esriSpatialRelIntersects",
    resultRecordCount: "1500",
  });
  return pitaiKadastara(p, `bbox=${bbox}`);
}

export function parcelPoId(id: string) {
  const p = new URLSearchParams({ ...OSNOVNI, where: `nationalcadastralref='${id}'` });
  return pitaiKadastara(p, `id=${encodeURIComponent(id)}`);
}

/** Очертание на сграда по идентификатор (ek.reg.imm.bld) от INSPIRE Building. */
export async function sgradaPoId(id: string): Promise<GeoJSON.Geometry | null> {
  const p = new URLSearchParams({
    where: `id_localid='${id}'`,
    outFields: "id_localid",
    returnGeometry: "true",
    outSR: "4326",
    f: "geojson",
  });
  try {
    const r = await fetch(`https://inspire.cadastre.bg/arcgis/rest/services/Building/MapServer/0/query?${p}`, {
      signal: AbortSignal.timeout(12000),
    });
    if (!r.ok) return null;
    const j = (await r.json()) as GeoJSON.FeatureCollection;
    return j.features?.[0]?.geometry ?? null;
  } catch {
    return null;
  }
}

/** Очертание на самостоятелен обект (апартамент) по пълния му идентификатор, от отворените данни на АГКК. */
type KonturiFail = { v: string; g: number[][][]; d: Record<string, number> };
const konturiKesh = new Map<string, Promise<KonturiFail | null>>();
export async function konturObekt(id: string): Promise<GeoJSON.Polygon | null> {
  const p = id.split(".");
  if (p.length !== 5) return null;
  const k = `${p[0]}/${p[1]}`;
  let f = konturiKesh.get(k);
  if (!f) {
    f = fetch(`/kadastar/konturi/${k}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<KonturiFail>) : null))
      .catch(() => null);
    konturiKesh.set(k, f);
  }
  const fail = await f;
  const gi = fail?.d[p.slice(2).join(".")];
  if (!fail || gi === undefined) return null;
  const rings = fail.g[gi].map((r) => {
    const out: number[][] = [];
    for (let i = 0; i + 1 < r.length; i += 2) out.push([r[i] / 1e6 + 22, r[i + 1] / 1e6 + 41]);
    return out;
  });
  return { type: "Polygon", coordinates: rings };
}

/** Център и граница на полигон (за приближаване и сметки). */
// Дали точката е вътре в многоъгълника (лъч надясно, четен/нечетен брой пресичания).
function vPrasten(t: { lat: number; lng: number }, r: number[][]) {
  let vatre = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > t.lat) !== (yj > t.lat) && t.lng < ((xj - xi) * (t.lat - yi)) / (yj - yi) + xi) vatre = !vatre;
  }
  return vatre;
}

export function vParcela(t: { lat: number; lng: number }, g: GeoJSON.Geometry) {
  const poligoni = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
  return poligoni.some((p) => p.length > 0 && vPrasten(t, p[0]) && !p.slice(1).some((dupka) => vPrasten(t, dupka)));
}

export function centarIGranici(g: GeoJSON.Geometry | null) {
  const tochki: number[][] = [];
  if (g?.type === "Polygon") g.coordinates.forEach((r) => tochki.push(...r));
  else if (g?.type === "MultiPolygon") g.coordinates.forEach((p) => p.forEach((r) => tochki.push(...r)));
  if (!tochki.length) return null;
  let w = 180, s = 90, e = -180, n = -90, sx = 0, sy = 0;
  for (const [x, y] of tochki) {
    w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y);
    sx += x; sy += y;
  }
  return { centar: { lat: sy / tochki.length, lng: sx / tochki.length }, w, s, e, n };
}

// ---------------------------------------------------------------------------
// OpenStreetMap (Overpass): ток и къщи
// ---------------------------------------------------------------------------

// Безплатните сървъри на OpenStreetMap понякога са претоварени (504),
// затова се пробват един след друг.
const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];

export type OsmElement = {
  type: "node" | "way";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  geometry?: { lat: number; lon: number }[];
  tags?: Record<string, string>;
};

async function overpassEdin(url: string, q: string, signal: AbortSignal): Promise<OsmElement[]> {
  const r = await fetch(url, {
    method: "POST",
    body: "data=" + encodeURIComponent(q),
    headers: { "content-type": "application/x-www-form-urlencoded" },
    signal,
  });
  if (!r.ok) throw new Error(`Overpass ${r.status}`);
  const j = (await r.json()) as { elements?: OsmElement[] };
  if (!Array.isArray(j.elements)) throw new Error("Overpass: празен отговор");
  return j.elements;
}

// Питаме всички сървъри наведнъж и взимаме първия отговор; ако никой не
// отговори, пробваме още веднъж след кратка пауза.
export async function overpass(q: string, signal?: AbortSignal): Promise<OsmElement[]> {
  let posledna: unknown;
  for (let opit = 0; opit < 2; opit++) {
    if (opit > 0) await new Promise((r) => setTimeout(r, 2000));
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    const k = new AbortController();
    const s = AbortSignal.any([k.signal, AbortSignal.timeout(20000), ...(signal ? [signal] : [])]);
    try {
      const rez = await Promise.any(OVERPASS.map((u) => overpassEdin(u, q, s)));
      k.abort();
      return rez;
    } catch (e) {
      if (signal?.aborted) throw e;
      posledna = e instanceof AggregateError ? e.errors[0] : e;
    }
  }
  throw posledna instanceof Error ? posledna : new Error("OpenStreetMap не отговаря");
}

export type TokBlizo = {
  kashta?: number;
  stalb?: number;
  trafopost?: number;
  stalbPoz?: LatLng;
  trafoPoz?: LatLng;
};

/**
 * Какво има около парцела: най-близката сграда (къща), най-близкият
 * стълб и най-близкият трафопост, в метри от центъра на парцела.
 * Сградите на самия парцел се прескачат (по-близо от 8 м до центъра).
 */
export async function tokOkoloParcela(c: LatLng, signal?: AbortSignal): Promise<TokBlizo> {
  const a = `${c.lat.toFixed(6)},${c.lng.toFixed(6)}`;
  const q = `[out:json][timeout:25];(
    way(around:400,${a})[building];
    node(around:1500,${a})[power~"^(pole|tower)$"];
    node(around:3000,${a})[power~"^(transformer|substation)$"];
    way(around:3000,${a})[power~"^(transformer|substation)$"];
  );out center tags;`;
  const el = await overpass(q, signal);
  const res: TokBlizo = {};
  for (const e of el) {
    const p = e.center ?? (e.lat != null && e.lon != null ? { lat: e.lat, lon: e.lon } : null);
    if (!p) continue;
    const poz = { lat: p.lat, lng: p.lon };
    const d = razstoyanie(c, poz);
    const t = e.tags ?? {};
    if (t.building) {
      if (d > 8 && (res.kashta == null || d < res.kashta)) res.kashta = d;
    } else if (t.power === "pole" || t.power === "tower") {
      if (res.stalb == null || d < res.stalb) { res.stalb = d; res.stalbPoz = poz; }
    } else if (t.power === "transformer" || t.power === "substation") {
      if (res.trafopost == null || d < res.trafopost) { res.trafopost = d; res.trafoPoz = poz; }
    }
  }
  return res;
}

/** Електромрежата в правоъгълник, като GeoJSON за слоя на картата. */
export async function tokVPravoagalnik(
  s: number, w: number, n: number, e: number, signal?: AbortSignal,
): Promise<GeoJSON.FeatureCollection> {
  const bb = [s, w, n, e].map((x) => x.toFixed(5)).join(",");
  const q = `[out:json][timeout:25];(
    way[power~"^(line|minor_line|cable)$"](${bb});
    node[power~"^(tower|pole|transformer|substation)$"](${bb});
    way[power~"^(substation|transformer)$"](${bb});
  );out geom tags;`;
  const el = await overpass(q, signal);
  const features: GeoJSON.Feature[] = [];
  for (const x of el) {
    const t = x.tags?.power ?? "";
    if (x.type === "node" && x.lat != null && x.lon != null) {
      features.push({
        type: "Feature",
        properties: { vid: t === "pole" || t === "tower" ? "stalb" : "trafo", napr: x.tags?.voltage ?? "" },
        geometry: { type: "Point", coordinates: [x.lon, x.lat] },
      });
    } else if (x.geometry?.length) {
      const coords = x.geometry.map((p) => [p.lon, p.lat]);
      if (t === "substation" || t === "transformer") {
        // Трафопост като сграда: точка в средата е по-четлива от контур.
        const sr = coords.reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]);
        features.push({
          type: "Feature",
          properties: { vid: "trafo", napr: x.tags?.voltage ?? "" },
          geometry: { type: "Point", coordinates: [sr[0] / coords.length, sr[1] / coords.length] },
        });
      } else {
        features.push({
          type: "Feature",
          properties: { vid: t === "line" ? "vn" : "nn", napr: x.tags?.voltage ?? "" },
          geometry: { type: "LineString", coordinates: coords },
        });
      }
    }
  }
  return { type: "FeatureCollection", features };
}

// ---------------------------------------------------------------------------
// Отворени данни на АГКК (КАИС): вид собственост, вид територия, НТП, категория
// ---------------------------------------------------------------------------

// Файловете са в /kadastar/<ЕКАТТЕ>.json, по един за землище, и се теглят
// само за землището на избрания парцел, затова не натоварват сайта.
type KadastarFail = {
  v: string; // дата на данните от АГКК
  s: { u: string[]; c: string[]; p: string[]; t: string[] }; // речници
  d: Record<string, [number, number, number, number, number]>; // ид без ЕКАТТЕ -> [НТП, категория, собственост, територия, площ]
};

export type KadastarDanni = {
  ntp: string;
  kategoriya: string;
  sobstvenost: string;
  teritoriya: string;
  plosht: number;
  data: string;
};

const kadastarKesh = new Map<string, Promise<KadastarFail | null>>();

export async function kadastarZaParcel(id: string): Promise<KadastarDanni | "nyama-zemlishte" | "nyama-imot"> {
  const [ek, ...ostatak] = id.split(".");
  let p = kadastarKesh.get(ek);
  if (!p) {
    p = fetch(`/kadastar/${ek}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<KadastarFail>) : null))
      .catch(() => null);
    kadastarKesh.set(ek, p);
  }
  const f = await p;
  if (!f) {
    kadastarKesh.delete(ek);
    return "nyama-zemlishte";
  }
  const z = f.d[ostatak.join(".")];
  if (!z) return "nyama-imot";
  const ime = (arr: string[], i: number) => (arr[i] && arr[i] !== "Няма стойност" && arr[i] !== "Няма данни" ? arr[i] : "");
  return {
    ntp: ime(f.s.u, z[0]),
    kategoriya: ime(f.s.c, z[1]),
    sobstvenost: ime(f.s.p, z[2]),
    teritoriya: ime(f.s.t, z[3]),
    plosht: z[4],
    data: f.v,
  };
}

// Сгради и самостоятелни обекти (апартаменти, магазини, гаражи) в парцела.
// Файлове /kadastar/obekti/<ЕКАТТЕ>/<район>.json, по един за кадастрален район.
type ObektiFail = {
  v: string;
  s: { f: string[]; a: string[]; p: string[] };
  d: Record<string, { b: [number, number, number, number, number][]; u: [number, string, number, number, string, string, string, number][] }>;
};

export type Obekt = { nomer: string; vid: string; plosht: number; etazh: string; vhod: string; sobstvenost: string };
export type Sgrada = { nomer: string; vid: string; etazhi: number; broiObekti: number; plosht: number; obekti: Obekt[] };

const obektiKesh = new Map<string, Promise<ObektiFail | null>>();

export async function sgradiVParcel(id: string): Promise<{ sgradi: Sgrada[]; data: string } | null> {
  const [ek, reg, imm] = id.split(".");
  if (!ek || !reg || !imm) return null;
  const k = `${ek}/${reg}`;
  let p = obektiKesh.get(k);
  if (!p) {
    p = fetch(`/kadastar/obekti/${k}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<ObektiFail>) : null))
      .catch(() => null);
    obektiKesh.set(k, p);
  }
  const f = await p;
  if (!f) {
    obektiKesh.delete(k);
    return null;
  }
  const z = f.d[imm];
  if (!z) return { sgradi: [], data: f.v };
  const ime = (arr: string[], i: number) => (arr[i] && arr[i] !== "Няма стойност" && arr[i] !== "Няма данни" ? arr[i] : "");
  const sgradi: Sgrada[] = z.b.map((b) => ({
    nomer: `${ek}.${reg}.${imm}.${b[0]}`,
    vid: ime(f.s.f, b[1]),
    etazhi: b[2],
    broiObekti: b[3],
    plosht: b[4],
    obekti: [],
  }));
  for (const u of z.u) {
    let s = sgradi.find((x) => x.nomer.endsWith(`.${u[0]}`));
    if (!s) {
      s = { nomer: `${ek}.${reg}.${imm}.${u[0]}`, vid: "", etazhi: 0, broiObekti: 0, plosht: 0, obekti: [] };
      sgradi.push(s);
    }
    s.obekti.push({ nomer: `${s.nomer}.${u[1]}`, vid: ime(f.s.a, u[2]), plosht: u[3], etazh: u[4], vhod: u[5], sobstvenost: ime(f.s.p, u[7]) });
  }
  for (const s of sgradi) s.obekti.sort((a, b) => (parseInt(a.nomer.split(".").pop()!) || 0) - (parseInt(b.nomer.split(".").pop()!) || 0));
  sgradi.sort((a, b) => (parseInt(a.nomer.split(".").pop()!) || 0) - (parseInt(b.nomer.split(".").pop()!) || 0));
  return { sgradi, data: f.v };
}

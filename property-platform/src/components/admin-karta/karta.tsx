"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { KartaDanni, KartaObyava } from "@/lib/admin-karta";
import { PROPERTY_TYPE_LABELS } from "@/lib/listing-labels";
import type { PropertyType } from "@/lib/types/database";
import {
  ID_RE,
  centarIGranici,
  vParcela,
  metri,
  parcelPoId,
  parceliVPravoagalnik,
  tokOkoloParcela,
  kadastarZaParcel,
  konturObekt,
  sgradaPoId,
  sgradiVParcel,
  type Sgrada,
  type KadastarDanni,
  tokVPravoagalnik,
  type TokBlizo,
} from "./geo";

/**
 * Карта на имотите: за админа (/admin/karta) и за всички (/karta, admin=false
 * без филтъра „само от собственици“).
 *
 * Пътят е като на lauravel: България → област → община → населено място
 * → обява. На всяко ниво мехурчетата показват колко обяви има там, а
 * отстрани стои същото като списък, за да се стига и без точно цъкане
 * (90% от хората са на телефон).
 *
 * Основата е Google Maps (карта или сателит). Отгоре:
 *   - областите от public/data/bulgaria-provinces.geojson (Natural Earth),
 *   - парцелите от кадастъра (АГКК INSPIRE) при силно приближение,
 *   - електромрежата от OpenStreetMap при приближение.
 */

// Цветовете от логото (globals.css): brand-600 и accent-500.
const SINIO = "#1a5180";
const TAMNO = "#132f49";
const ZELENO = "#2bb98c";
const ZELENO_TAMNO = "#1d9a73";

const ZUM_PARCELI = 16;
const ZUM_TOK = 15;

type Nivo =
  | { vid: "bg" }
  | { vid: "oblast"; o: string }
  | { vid: "obshtina"; o: string; m: string }
  | { vid: "myasto"; o: string; m: string; g: number };

type Sdelka = "vsichki" | "sale" | "rent";

type Parcel = {
  id: string;
  plosht: number | null;
  geometry: GeoJSON.Geometry;
  centar: { lat: number; lng: number };
};

type Grupa = { ime: string; broi: number; lat: number; lng: number };

const evro = (n: number) => n.toLocaleString("bg-BG", { maximumFractionDigits: 0 }) + " €";
const broi = (n: number) => n.toLocaleString("bg-BG");

function obyaviDuma(n: number) {
  return n === 1 ? "обява" : "обяви";
}

/** Средна точка на група населени места, претеглена по броя обяви. */
function sredna(tochki: { lat: number; lng: number; w: number }[]) {
  let la = 0, ln = 0, w = 0;
  for (const t of tochki) { la += t.lat * t.w; ln += t.lng * t.w; w += t.w; }
  return w ? { lat: la / w, lng: ln / w } : { lat: 42.75, lng: 25.3 };
}

// ---------------------------------------------------------------------------
// Зареждане на Google Maps
// ---------------------------------------------------------------------------

let googleObeshtanie: Promise<void> | null = null;

export function zarediGoogle(kluch: string) {
  if (googleObeshtanie) return googleObeshtanie;
  googleObeshtanie = new Promise<void>((resolve, reject) => {
    const w = window as unknown as Record<string, unknown>;
    w.__imotpointKarta = () => resolve();
    const s = document.createElement("script");
    s.src =
      "https://maps.googleapis.com/maps/api/js?key=" +
      encodeURIComponent(kluch) +
      "&v=weekly&language=bg&region=BG&loading=async&callback=__imotpointKarta";
    s.async = true;
    s.onerror = () => {
      googleObeshtanie = null;
      reject(new Error("Google Maps не се зареди"));
    };
    document.head.appendChild(s);
  }).then(async () => {
    await google.maps.importLibrary("maps");
  });
  return googleObeshtanie;
}

// Мехурче с брой и име (HTML върху картата). Класът се прави след като
// Google е зареден, защото наследява google.maps.OverlayView.
type Mehurche = google.maps.OverlayView & { mahni(): void };
let MehurcheKlas: (new (
  poz: google.maps.LatLngLiteral,
  html: string,
  klas: string,
  onClick: () => void,
) => Mehurche) | null = null;

function napraviMehurcheKlas() {
  if (MehurcheKlas) return MehurcheKlas;
  class M extends google.maps.OverlayView {
    private div: HTMLButtonElement | null = null;
    constructor(
      private poz: google.maps.LatLngLiteral,
      private html: string,
      private klas: string,
      private onClick: () => void,
    ) {
      super();
    }
    onAdd() {
      const d = document.createElement("button");
      d.type = "button";
      d.className = this.klas;
      d.innerHTML = this.html;
      d.style.position = "absolute";
      d.addEventListener("click", (e) => {
        e.stopPropagation();
        this.onClick();
      });
      this.div = d;
      this.getPanes()?.overlayMouseTarget.appendChild(d);
    }
    draw() {
      const p = this.getProjection()?.fromLatLngToDivPixel(this.poz);
      if (!p || !this.div) return;
      this.div.style.left = p.x + "px";
      this.div.style.top = p.y + "px";
    }
    onRemove() {
      this.div?.remove();
      this.div = null;
    }
    mahni() {
      this.setMap(null);
    }
  }
  MehurcheKlas = M;
  return M;
}

function bezopasno(t: string) {
  return t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

// ---------------------------------------------------------------------------

/** Колко търсения „Търся имот“ има на едно място (квартал или град). */
export type TarsyatTochka = {
  c: string;
  g: string;
  k: string | null;
  kn: string | null;
  la: number;
  ln: number;
  b: number;
};

// Под този зум „търсят“ се събират по градове, над него се показват по квартали.
const ZUM_TARSYAT_KVARTALI = 12;

export function AdminKarta({
  danni,
  kluch,
  admin = true,
  tarsyat = [],
}: {
  danni: KartaDanni;
  kluch: string | null;
  admin?: boolean;
  tarsyat?: TarsyatTochka[];
}) {
  const { gradove, kvartali, obyavi } = danni;

  const [nivo, setNivo] = useState<Nivo>({ vid: "bg" });
  const [sdelka, setSdelka] = useState<Sdelka>("vsichki");
  const [vidove, setVidove] = useState<Set<string>>(new Set());
  const router = useRouter();
  const [samoSobstvenici, setSamoSobstvenici] = useState(false);
  const [satelit, setSatelit] = useState(false);
  const [sloiParceli, setSloiParceli] = useState(true);
  const [sloiTok, setSloiTok] = useState(false);
  const [sloiTarsyat, setSloiTarsyat] = useState(true);
  const tarsyatRef = useRef<Mehurche[]>([]);
  const [gotova, setGotova] = useState(false);
  const [greshka, setGreshka] = useState<string | null>(kluch ? null : "nyama-kluch");
  const [zum, setZum] = useState(7);
  const [zarezhda, setZarezhda] = useState<string | null>(null);
  const [parcel, setParcel] = useState<Parcel | null>(null);
  const [tokOpit, setTokOpit] = useState(0);
  const [kadRez, setKadRez] = useState<{ id: string; r: KadastarDanni | "nyama-zemlishte" | "nyama-imot" } | null>(null);
  const [sgRez, setSgRez] = useState<{ id: string; r: { sgradi: Sgrada[]; data: string } | null } | null>(null);
  const sg = !parcel ? null : sgRez?.id === parcel.id ? sgRez.r : "zarezhda";
  const [otvorenaSgrada, setOtvorenaSgrada] = useState<string | null>(null);
  const kad = !parcel ? null : kadRez?.id === parcel.id ? kadRez.r : "zarezhda";
  const [tokRez, setTokRez] = useState<{ id: string; r: TokBlizo | "greshka" } | null>(null);
  const tok: TokBlizo | "zarezhda" | "greshka" | null = !parcel
    ? null
    : tokRez?.id === parcel.id
      ? tokRez.r
      : "zarezhda";
  const [idTarsene, setIdTarsene] = useState("");
  const [idGreshka, setIdGreshka] = useState<string | null>(null);
  const [mestaTarsene, setMestaTarsene] = useState("");
  const [panelOtvoren, setPanelOtvoren] = useState(true);
  const panelRef = useRef<HTMLDivElement>(null);
  const [kvartal, setKvartal] = useState<number | null>(null);

  const kartaDiv = useRef<HTMLDivElement>(null);
  const kartaRef = useRef<google.maps.Map | null>(null);
  const oblastiRef = useRef<google.maps.Data | null>(null);
  const parceliRef = useRef<google.maps.Data | null>(null);
  const tokRef = useRef<google.maps.Data | null>(null);
  const tochkaRef = useRef<google.maps.Data | null>(null);
  const sgradaRef = useRef<google.maps.Data | null>(null);
  const obektRef = useRef<google.maps.Data | null>(null);
  const mehurchetaRef = useRef<Mehurche[]>([]);
  const nivoRef = useRef(nivo);
  useEffect(() => {
    nivoRef.current = nivo;
  }, [nivo]);

  // ---- филтрите -----------------------------------------------------------

  const minavat = useCallback(
    (o: KartaObyava) =>
      (sdelka === "vsichki" || o.d === sdelka) &&
      (!vidove.size || vidove.has(o.p)) &&
      (!samoSobstvenici || o.s),
    [sdelka, vidove, samoSobstvenici],
  );

  const filtrirani = useMemo(() => obyavi.filter(minavat), [obyavi, minavat]);

  const vidoveNalichni = useMemo(() => {
    const m = new Map<string, number>();
    for (const o of obyavi) if ((sdelka === "vsichki" || o.d === sdelka) && (!samoSobstvenici || o.s)) m.set(o.p, (m.get(o.p) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [obyavi, sdelka, samoSobstvenici]);

  // Групи за текущото ниво: области, общини или населени места.
  const grupi = useMemo(() => {
    const po = new Map<string, { ime: string; t: { lat: number; lng: number; w: number }[]; broi: number; pr: boolean }>();
    const broiPoGrad = new Map<number, number>();
    for (const o of filtrirani) broiPoGrad.set(o.g, (broiPoGrad.get(o.g) ?? 0) + 1);
    for (const [gi, n] of broiPoGrad) {
      const g = gradove[gi];
      let kluchG: string, ime: string;
      if (nivo.vid === "bg") { kluchG = g.o; ime = g.o; }
      else if (g.o !== nivo.o) continue;
      else if (nivo.vid === "oblast") { kluchG = g.m; ime = g.m; }
      else if (g.m !== nivo.m) continue;
      else { kluchG = String(gi); ime = (g.v ? "с. " : "гр. ") + g.n; }
      const x = po.get(kluchG) ?? { ime, t: [], broi: 0, pr: !!g.pr };
      x.t.push({ lat: g.la, lng: g.ln, w: n });
      x.broi += n;
      po.set(kluchG, x);
    }
    const out: (Grupa & { kluch: string; pr: boolean })[] = [];
    for (const [k, x] of po) out.push({ kluch: k, ime: x.ime, broi: x.broi, pr: x.pr && nivo.vid !== "bg", ...sredna(x.t) });
    return out.sort((a, b) => b.broi - a.broi);
  }, [filtrirani, gradove, nivo]);

  const obshto = useMemo(() => grupi.reduce((s, g) => s + g.broi, 0), [grupi]);

  const obyaviNaMyastoto = useMemo(() => {
    if (nivo.vid !== "myasto") return [];
    return filtrirani
      .filter((o) => o.g === nivo.g)
      .sort((a, b) => Number(b.s) - Number(a.s) || (a.c ?? 1e12) - (b.c ?? 1e12));
  }, [filtrirani, nivo]);

  // Кварталите на избраното място (само ако са поне два).
  const kvartaliNaMyastoto = useMemo(() => {
    const m = new Map<number, number>();
    for (const o of obyaviNaMyastoto) if (o.k !== undefined) m.set(o.k, (m.get(o.k) ?? 0) + 1);
    const out = [...m.entries()]
      .map(([k, n]) => ({ k, broi: n, ime: kvartali[k].n, la: kvartali[k].la, ln: kvartali[k].ln }))
      .sort((a, b) => b.broi - a.broi);
    return out.length >= 2 ? out : [];
  }, [obyaviNaMyastoto, kvartali]);

  const pokazaniObyavi = useMemo(
    () => (kvartal === null ? obyaviNaMyastoto : obyaviNaMyastoto.filter((o) => o.k === kvartal)),
    [obyaviNaMyastoto, kvartal],
  );

  // Броят по области за оцветяването на картата на България.
  const broiPoOblast = useMemo(() => {
    const m = new Map<string, number>();
    for (const o of filtrirani) {
      const r = gradove[o.g].o;
      m.set(r, (m.get(r) ?? 0) + 1);
    }
    return m;
  }, [filtrirani, gradove]);

  // ---- навигация -----------------------------------------------------------

  const pokazhiGrupi = useCallback(
    (spisak: { lat: number; lng: number }[], maxZum: number) => {
      const map = kartaRef.current;
      if (!map || !spisak.length) return;
      if (spisak.length === 1) {
        map.setCenter(spisak[0]);
        map.setZoom(maxZum);
        return;
      }
      const b = new google.maps.LatLngBounds();
      spisak.forEach((p) => b.extend(p));
      map.fitBounds(b, 60);
      google.maps.event.addListenerOnce(map, "idle", () => {
        if ((map.getZoom() ?? 0) > maxZum) map.setZoom(maxZum);
      });
    },
    [],
  );

  const tochkiNa = useCallback(
    (fn: (gi: number) => boolean) => {
      const s = new Set<number>();
      for (const o of filtrirani) if (fn(o.g)) s.add(o.g);
      return [...s].map((gi) => ({ lat: gradove[gi].la, lng: gradove[gi].ln }));
    },
    [filtrirani, gradove],
  );

  const kamBG = useCallback(() => {
    setNivo({ vid: "bg" });
    setKvartal(null);
    const map = kartaRef.current;
    if (map) {
      map.setCenter({ lat: 42.73, lng: 25.4 });
      map.setZoom(window.innerWidth < 640 ? 6 : 7);
    }
  }, []);

  const kamOblast = useCallback(
    (o: string) => {
      setNivo({ vid: "oblast", o });
      setKvartal(null);
      let pokazano = false;
      oblastiRef.current?.forEach((f) => {
        if (f.getProperty("name") !== o || pokazano) return;
        const b = new google.maps.LatLngBounds();
        f.getGeometry()?.forEachLatLng((ll) => b.extend(ll));
        kartaRef.current?.fitBounds(b, 30);
        pokazano = true;
      });
      if (!pokazano) pokazhiGrupi(tochkiNa((gi) => gradove[gi].o === o), 10);
    },
    [gradove, pokazhiGrupi, tochkiNa],
  );

  const kamObshtina = useCallback(
    (o: string, m: string) => {
      setNivo({ vid: "obshtina", o, m });
      setKvartal(null);
      pokazhiGrupi(tochkiNa((gi) => gradove[gi].o === o && gradove[gi].m === m), 12);
    },
    [gradove, pokazhiGrupi, tochkiNa],
  );

  const kamMyasto = useCallback(
    (gi: number) => {
      const g = gradove[gi];
      setNivo({ vid: "myasto", o: g.o, m: g.m, g: gi });
      setKvartal(null);
      setPanelOtvoren(true);
      const map = kartaRef.current;
      if (map) {
        map.panTo({ lat: g.la, lng: g.ln });
        if ((map.getZoom() ?? 0) < 13) map.setZoom(g.v ? 14 : 13);
      }
    },
    [gradove],
  );

  const natisniGrupa = useCallback(
    (k: string) => {
      const n = nivoRef.current;
      if (n.vid === "bg") kamOblast(k);
      else if (n.vid === "oblast") kamObshtina(n.o, k);
      else kamMyasto(Number(k));
    },
    [kamOblast, kamObshtina, kamMyasto],
  );

  const izberiParcel = useCallback((f: google.maps.Data.Feature) => {
    const id = String(f.getProperty("nationalcadastralref") ?? "");
    const plosht = Number(f.getProperty("areavalue")) || null;
    // toGeoJson може да извика функцията по-късно, затова работим вътре в нея.
    f.toGeoJson((g) => {
      const geometry = (g as GeoJSON.Feature).geometry;
      const cg = centarIGranici(geometry);
      if (!cg || !geometry) return;
      setParcel({ id, plosht, geometry, centar: cg.centar });
      setPanelOtvoren(true);
      // Картата на парцела е най-горе в панела: показваме я.
      panelRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    });
  }, []);

  // ---- картата ---------------------------------------------------------------

  useEffect(() => {
    if (!kluch || !kartaDiv.current) return;
    let otkaz = false;
    zarediGoogle(kluch)
      .then(() => {
        if (otkaz || !kartaDiv.current || kartaRef.current) return;
        const map = new google.maps.Map(kartaDiv.current, {
          center: { lat: 42.73, lng: 25.4 },
          zoom: window.innerWidth < 640 ? 6 : 7,
          mapTypeId: "roadmap",
          disableDefaultUI: true,
          zoomControl: true,
          fullscreenControl: true,
          scaleControl: true,
          clickableIcons: false,
          gestureHandling: "greedy",
          // По-тихи цветове, за да се четат нашите мехурчета и граници.
          styles: [
            { featureType: "poi", stylers: [{ visibility: "off" }] },
            { featureType: "transit", stylers: [{ visibility: "off" }] },
            { featureType: "administrative.province", elementType: "geometry.stroke", stylers: [{ visibility: "off" }] },
          ],
        });
        kartaRef.current = map;

        const oblasti = new google.maps.Data({ map });
        oblasti.loadGeoJson("/data/bulgaria-provinces.geojson");
        oblasti.addListener("click", (e: google.maps.Data.MouseEvent) => {
          const ime = e.feature.getProperty("name") as string;
          if (nivoRef.current.vid === "bg") kamOblast(ime);
        });
        oblasti.addListener("mouseover", (e: google.maps.Data.MouseEvent) => {
          if (nivoRef.current.vid === "bg") oblasti.overrideStyle(e.feature, { strokeWeight: 3 });
        });
        oblasti.addListener("mouseout", () => oblasti.revertStyle());
        oblastiRef.current = oblasti;

        const parceli = new google.maps.Data({ map });
        let poslednoCykane = 0;
        parceli.addListener("click", (e: google.maps.Data.MouseEvent) => {
          poslednoCykane = Date.now();
          izberiParcel(e.feature);
        });
        parceliRef.current = parceli;
        // Резервен път: ако цъкането не стигне до слоя с парцелите (други слоеве
        // отгоре), търсим сами в кой парцел е точката.
        map.addListener("click", (e: google.maps.MapMouseEvent) => {
          if (!e.latLng || Date.now() - poslednoCykane < 400) return;
          if ((map.getZoom() ?? 0) < 16) return;
          const tochka = { lat: e.latLng.lat(), lng: e.latLng.lng() };
          let nameren = false;
          parceli.forEach((f) => {
            f.toGeoJson((x) => {
              const g = (x as GeoJSON.Feature).geometry;
              if (!nameren && g && vParcela(tochka, g)) {
                nameren = true;
                izberiParcel(f);
              }
            });
          });
        });

        tokRef.current = new google.maps.Data({ map });
        tochkaRef.current = new google.maps.Data({ map });
        sgradaRef.current = new google.maps.Data({ map });
        sgradaRef.current.setStyle({ fillColor: "#f59e0b", fillOpacity: 0.5, strokeColor: "#f59e0b", strokeWeight: 3, zIndex: 5, clickable: false });
        obektRef.current = new google.maps.Data({ map });
        obektRef.current.setStyle({ fillColor: "#ef4444", fillOpacity: 0.6, strokeColor: "#ffffff", strokeWeight: 2.5, zIndex: 6, clickable: false });

        map.addListener("zoom_changed", () => setZum(map.getZoom() ?? 7));
        setGotova(true);
      })
      .catch(() => setGreshka("ne-se-zaredi"));
    return () => {
      otkaz = true;
    };
    // izberiParcel и kamOblast четат само refs; картата се прави веднъж.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kluch]);

  // Карта / сателит
  useEffect(() => {
    kartaRef.current?.setMapTypeId(satelit ? "hybrid" : "roadmap");
  }, [satelit, gotova]);

  // Оцветяване на областите
  useEffect(() => {
    const d = oblastiRef.current;
    if (!d) return;
    const max = Math.max(1, ...broiPoOblast.values());
    d.setStyle((f) => {
      const ime = f.getProperty("name") as string;
      const n = broiPoOblast.get(ime) ?? 0;
      // При силно приближение областите не поемат цъкането, за да може да
      // се избере парцел под тях.
      const blizo = zum >= 12;
      if (nivo.vid === "bg") {
        return {
          fillColor: ZELENO,
          fillOpacity: blizo ? 0 : n ? 0.12 + 0.5 * Math.sqrt(n / max) : 0.04,
          strokeColor: TAMNO,
          strokeWeight: 1,
          strokeOpacity: blizo ? 0.4 : 0.7,
          clickable: !blizo,
          cursor: "pointer",
          zIndex: 0,
        };
      }
      const izbrana = ime === nivo.o;
      return {
        fillOpacity: izbrana ? 0 : 0.18,
        fillColor: "#ffffff",
        strokeColor: izbrana ? ZELENO_TAMNO : TAMNO,
        strokeWeight: izbrana ? 3 : 0.6,
        strokeOpacity: izbrana ? 1 : 0.4,
        clickable: false,
        zIndex: 0,
      };
    });
  }, [broiPoOblast, nivo, gotova, zum]);

  // Мехурчетата
  useEffect(() => {
    const map = kartaRef.current;
    if (!map || !gotova) return;
    const M = napraviMehurcheKlas();
    mehurchetaRef.current.forEach((m) => m.mahni());
    mehurchetaRef.current = [];

    const novi: Mehurche[] = [];
    if (nivo.vid === "myasto") {
      // Обявите със свои координати: точка на точното място. Останалите
      // са в списъка отстрани (мястото им е само населеното място).
      for (const o of pokazaniObyavi) {
        if (o.la == null || o.ln == null) continue;
        const html = `<span class="ak-pin${o.s ? " ak-pin-s" : ""}"></span>`;
        const m = new M({ lat: o.la, lng: o.ln }, html, "ak-pin-wrap", () =>
          admin ? window.open(`/listings/${o.id}`, "_blank", "noopener") : router.push(`/listings/${o.id}`),
        );
        m.setMap(map);
        novi.push(m);
      }
      const sKoord = kvartaliNaMyastoto.filter((k) => k.la != null && k.ln != null);
      for (const k of sKoord) {
        const m = new M(
          { lat: k.la!, lng: k.ln! },
          `<b>${broi(k.broi)}</b><small>${bezopasno(k.ime)}</small>`,
          kvartal === k.k ? "ak-bubble ak-bubble-on" : "ak-bubble",
          () => { setKvartal((x) => (x === k.k ? null : k.k)); setPanelOtvoren(true); },
        );
        m.setMap(map);
        novi.push(m);
      }
      const g = gradove[nivo.g];
      if (!sKoord.length) {
        const m = new M(
          { lat: g.la, lng: g.ln },
          `<b>${broi(pokazaniObyavi.length)}</b><small>${bezopasno((g.v ? "с. " : "гр. ") + g.n)}</small>`,
          g.pr ? "ak-bubble ak-bubble-on ak-bubble-pr" : "ak-bubble ak-bubble-on",
          () => setPanelOtvoren(true),
        );
        m.setMap(map);
        novi.push(m);
      }
    } else {
      for (const gr of grupi) {
        const m = new M(
          { lat: gr.lat, lng: gr.lng },
          `<b>${broi(gr.broi)}</b><small>${bezopasno(gr.ime)}</small>`,
          gr.pr ? "ak-bubble ak-bubble-pr" : "ak-bubble",
          () => natisniGrupa(gr.kluch),
        );
        m.setMap(map);
        novi.push(m);
      }
    }
    mehurchetaRef.current = novi;
  }, [grupi, nivo, pokazaniObyavi, kvartaliNaMyastoto, kvartal, kvartali, gradove, gotova, natisniGrupa, admin, router]);

  // „Търсят“: колко души търсят имот в квартала или града (от „Търся имот“).
  const tarsyatGradove = useMemo(() => {
    const m = new Map<string, TarsyatTochka>();
    for (const t of tarsyat) {
      const x = m.get(t.c);
      if (x) x.b += t.b;
      else m.set(t.c, { ...t, k: null, kn: null });
    }
    return [...m.values()];
  }, [tarsyat]);
  const tarsyatObshto = useMemo(() => tarsyatGradove.reduce((s, t) => s + t.b, 0), [tarsyatGradove]);

  useEffect(() => {
    const map = kartaRef.current;
    tarsyatRef.current.forEach((m) => m.mahni());
    tarsyatRef.current = [];
    if (!map || !gotova || !sloiTarsyat || !tarsyat.length) return;
    const M = napraviMehurcheKlas();
    const poKvartali = zum >= ZUM_TARSYAT_KVARTALI;
    const spisak = poKvartali ? tarsyat : tarsyatGradove;
    for (const t of spisak) {
      const ime = poKvartali && t.kn ? t.kn : t.g;
      const href = `/tarsya-imot?grad=${t.c}${poKvartali && t.k ? `&kvartal=${t.k}` : ""}`;
      const m = new M(
        { lat: t.la, lng: t.ln },
        `<b>търсят ${broi(t.b)}</b><small>${bezopasno(ime)}</small>`,
        "ak-tarsyat",
        () => router.push(href),
      );
      m.setMap(map);
      tarsyatRef.current.push(m);
    }
  }, [tarsyat, tarsyatGradove, sloiTarsyat, zum, gotova, router]);

  // ---- парцели от кадастъра ---------------------------------------------------


  // Стил на парцелите: избраният е зелен.
  useEffect(() => {
    parceliRef.current?.setStyle((f) => {
      const az = f.getProperty("nationalcadastralref") === parcel?.id;
      return {
        strokeColor: az ? ZELENO : satelit ? "#ffe14d" : SINIO,
        strokeWeight: az ? 4 : satelit ? 1.4 : 1,
        strokeOpacity: az ? 1 : 0.85,
        fillColor: az ? ZELENO : "#ffffff",
        fillOpacity: az ? 0.3 : 0.02,
        zIndex: az ? 20 : 10,
        clickable: true,
        cursor: "pointer",
      };
    });
  }, [parcel, satelit, gotova]);

  // Зареждане при движение на картата (с изчакване, за да не се пита при
  // всяко помръдване).
  useEffect(() => {
    const map = kartaRef.current;
    if (!map || !gotova) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    let kontrola: AbortController | null = null;
    let poslParceli = "";
    let poslTok = "";

    const zaredi = async () => {
      const b = map.getBounds();
      const z = map.getZoom() ?? 0;
      if (!b) return;
      const sw = b.getSouthWest(), ne = b.getNorthEast();
      const [w, s, e, n] = [sw.lng(), sw.lat(), ne.lng(), ne.lat()];

      const parceli = parceliRef.current!;
      if (!sloiParceli || z < ZUM_PARCELI) {
        if (poslParceli) { parceli.forEach((f) => parceli.remove(f)); poslParceli = ""; }
      } else {
        const kl = [w, s, e, n].map((x) => x.toFixed(4)).join(",");
        if (kl !== poslParceli && e - w <= 0.03 && n - s <= 0.02) {
          poslParceli = kl;
          setZarezhda("Зареждам парцелите…");
          try {
            const gj = await parceliVPravoagalnik(w, s, e, n);
            parceli.forEach((f) => parceli.remove(f));
            parceli.addGeoJson(gj);
          } catch {
            poslParceli = "";
          }
          setZarezhda(null);
        }
      }

      const tokD = tokRef.current!;
      if (!sloiTok || z < ZUM_TOK) {
        if (poslTok) { tokD.forEach((f) => tokD.remove(f)); poslTok = ""; }
      } else {
        const kl = [w, s, e, n].map((x) => x.toFixed(3)).join(",");
        if (kl !== poslTok && e - w <= 0.08 && n - s <= 0.05) {
          poslTok = kl;
          kontrola?.abort();
          kontrola = new AbortController();
          setZarezhda("Зареждам електромрежата…");
          try {
            const gj = await tokVPravoagalnik(s, w, n, e, kontrola.signal);
            tokD.forEach((f) => tokD.remove(f));
            tokD.addGeoJson(gj);
          } catch {
            poslTok = "";
          }
          setZarezhda(null);
        }
      }
    };

    const slushatel = map.addListener("idle", () => {
      clearTimeout(t);
      t = setTimeout(zaredi, 450);
    });
    zaredi();
    return () => {
      clearTimeout(t);
      kontrola?.abort();
      slushatel.remove();
    };
  }, [gotova, sloiParceli, sloiTok]);

  // Стил на тока
  useEffect(() => {
    tokRef.current?.setStyle((f) => {
      const vid = f.getProperty("vid");
      if (vid === "vn") return { strokeColor: "#e5202b", strokeWeight: 3, strokeOpacity: 0.9, clickable: false };
      if (vid === "nn") return { strokeColor: "#f59e0b", strokeWeight: 2, strokeOpacity: 0.95, clickable: false };
      const trafo = vid === "trafo";
      return {
        clickable: false,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: trafo ? 7 : 4,
          fillColor: trafo ? "#e5202b" : "#f59e0b",
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 1.5,
        },
      };
    });
  }, [gotova]);

  // Данни от кадастъра (отворени данни на АГКК) за избрания парцел
  useEffect(() => {
    if (!parcel) return;
    let zhiv = true;
    const id = parcel.id;
    kadastarZaParcel(id).then((r) => {
      if (zhiv) setKadRez({ id, r });
    });
    sgradiVParcel(id).then((r) => {
      if (!zhiv) return;
      setSgRez({ id, r });
      setOtvorenaSgrada(r && r.sgradi.length === 1 ? r.sgradi[0].nomer : null);
    });
    return () => {
      zhiv = false;
    };
  }, [parcel]);

  // Очертание на отворената сграда (INSPIRE Building)
  const [sgradaGeo, setSgradaGeo] = useState<{ id: string; ima: boolean } | null>(null);
  useEffect(() => {
    const d = sgradaRef.current;
    if (!d) return;
    d.forEach((f) => d.remove(f));
    if (!otvorenaSgrada) return;
    let zhiv = true;
    const id = otvorenaSgrada;
    sgradaPoId(id).then((g) => {
      if (!zhiv) return;
      setSgradaGeo({ id, ima: Boolean(g) });
      if (g) d.addGeoJson({ type: "Feature", properties: {}, geometry: g });
    });
    return () => {
      zhiv = false;
    };
  }, [otvorenaSgrada, gotova]);

  // Очертание на избрания апартамент (отворени данни на АГКК)
  const [izbranObekt, setIzbranObekt] = useState<string | null>(null);
  const [obektGeo, setObektGeo] = useState<{ id: string; ima: boolean } | null>(null);
  useEffect(() => {
    const d = obektRef.current;
    if (!d) return;
    d.forEach((f) => d.remove(f));
    if (!izbranObekt || !otvorenaSgrada || !izbranObekt.startsWith(otvorenaSgrada + ".")) return;
    let zhiv = true;
    const id = izbranObekt;
    konturObekt(id).then((g) => {
      if (!zhiv) return;
      setObektGeo({ id, ima: Boolean(g) });
      if (g) d.addGeoJson({ type: "Feature", properties: {}, geometry: g });
    });
    return () => {
      zhiv = false;
    };
  }, [izbranObekt, otvorenaSgrada, gotova]);

  // Ток около избрания парцел + линия до най-близкия стълб и трафопост
  useEffect(() => {
    const d = tochkaRef.current;
    d?.forEach((f) => d.remove(f));
    if (!parcel) return;
    const k = new AbortController();
    const id = parcel.id;
    tokOkoloParcela(parcel.centar, k.signal)
      .then((r) => {
        setTokRez({ id, r });
        if (!d) return;
        const c = [parcel.centar.lng, parcel.centar.lat];
        const f: GeoJSON.Feature[] = [];
        if (r.stalbPoz) f.push({ type: "Feature", properties: { vid: "do-stalb" }, geometry: { type: "LineString", coordinates: [c, [r.stalbPoz.lng, r.stalbPoz.lat]] } });
        if (r.trafoPoz) f.push({ type: "Feature", properties: { vid: "do-trafo" }, geometry: { type: "LineString", coordinates: [c, [r.trafoPoz.lng, r.trafoPoz.lat]] } });
        d.addGeoJson({ type: "FeatureCollection", features: f });
        d.setStyle((x) => ({
          strokeColor: x.getProperty("vid") === "do-trafo" ? "#e5202b" : "#f59e0b",
          strokeWeight: 2,
          strokeOpacity: 0.8,
          clickable: false,
        }));
      })
      .catch(() => { if (!k.signal.aborted) setTokRez({ id, r: "greshka" }); });
    return () => k.abort();
  }, [parcel, tokOpit]);

  // ---- търсене ------------------------------------------------------------------

  async function tarsiId(e: React.FormEvent) {
    e.preventDefault();
    const id = idTarsene.trim().replace(/\s+/g, "");
    if (!ID_RE.test(id)) {
      setIdGreshka("Идентификаторът е от вида 18277.1.233 (ЕКАТТЕ.масив.имот).");
      return;
    }
    setIdGreshka(null);
    setZarezhda("Търся в кадастъра…");
    try {
      const gj = await parcelPoId(id);
      const f = gj.features[0];
      const cg = f ? centarIGranici(f.geometry) : null;
      if (!f || !cg) {
        setIdGreshka("Няма такъв имот в кадастъра. Провери цифрите.");
        return;
      }
      setSloiParceli(true);
      setParcel({
        id,
        plosht: Number(f.properties?.areavalue) || null,
        geometry: f.geometry,
        centar: cg.centar,
      });
      const map = kartaRef.current;
      if (map) {
        const b = new google.maps.LatLngBounds({ lat: cg.s, lng: cg.w }, { lat: cg.n, lng: cg.e });
        map.fitBounds(b, 80);
        google.maps.event.addListenerOnce(map, "idle", () => {
          if ((map.getZoom() ?? 0) > 19) map.setZoom(19);
          if ((map.getZoom() ?? 0) < ZUM_PARCELI) map.setZoom(ZUM_PARCELI);
        });
      }
    } catch (err) {
      setIdGreshka(err instanceof Error ? err.message : "Кадастърът не отговаря.");
    } finally {
      setZarezhda(null);
    }
  }

  // Списък за търсачката на места: области, общини и населени места с обяви.
  const mesta = useMemo(() => {
    const oblasti = new Set<string>();
    const obshtini = new Map<string, string>();
    const naseleni = new Map<string, number>();
    for (const o of obyavi) {
      const g = gradove[o.g];
      oblasti.add(g.o);
      obshtini.set(`община ${g.m} (обл. ${g.o})`, `${g.o}|${g.m}`);
      naseleni.set(`${g.v ? "с." : "гр."} ${g.n}, общ. ${g.m}`, o.g);
    }
    return { oblasti: [...oblasti].sort(), obshtini, naseleni };
  }, [obyavi, gradove]);

  function tarsiMyasto(v: string) {
    setMestaTarsene(v);
    const t = v.trim();
    if (!t) return;
    const ob = t.replace(/^(област|обл\.)\s*/i, "");
    const o = mesta.oblasti.find((x) => x.toLowerCase() === ob.toLowerCase());
    if (o) { kamOblast(o); setMestaTarsene(""); return; }
    const m = mesta.obshtini.get(t);
    if (m) { const [oo, mm] = m.split("|"); kamObshtina(oo, mm); setMestaTarsene(""); return; }
    const g = mesta.naseleni.get(t);
    if (g !== undefined) { kamMyasto(g); setMestaTarsene(""); }
  }

  // ---- изглед ----------------------------------------------------------------------

  const g = nivo.vid === "myasto" ? gradove[nivo.g] : null;
  const zaglavieMyasto =
    nivo.vid === "bg" ? "в България"
      : nivo.vid === "oblast" ? `в обл. ${nivo.o}`
        : nivo.vid === "obshtina" ? `в общ. ${nivo.m}`
          : `в ${g!.v ? "с." : "гр."} ${g!.n}${kvartal !== null ? `, кв. ${kvartali[kvartal].n}` : ""}`;
  const broiNaNivo = nivo.vid === "myasto" ? pokazaniObyavi.length : obshto;
  const podskazka =
    nivo.vid === "bg" ? "Цъкни област на картата или от списъка."
      : nivo.vid === "oblast" ? "Цъкни община."
        : nivo.vid === "obshtina" ? "Цъкни населено място, за да видиш обявите."
          : "Обявите са подредени: първо от собственици, после по цена.";

  return (
    <div className="relative flex h-[calc(100dvh-4.8rem)] flex-col bg-slate-50 lg:flex-row">
      {/* Картата */}
      <div className="relative min-h-0 flex-1 lg:order-2">
        <div ref={kartaDiv} className="absolute inset-0" />

        {greshka && (
          <div className="absolute inset-0 grid place-items-center bg-brand-50 p-6 text-center">
            <div className="max-w-md rounded-2xl border border-brand-100 bg-white p-6 shadow-sm">
              <p className="font-display text-xl text-brand-900">Картата на Google още не е включена</p>
              <p className="mt-2 text-sm text-slate-600">
                {greshka === "nyama-kluch"
                  ? "Липсва ключът за Google Maps в настройките на сайта. Той вече е добавен във Vercel и тръгва със следващото качване на сайта."
                  : "Google Maps не се зареди. Провери интернета и презареди страницата. Ако не помогне, ключът може още да се активира (до 5 минути)."}
              </p>
            </div>
          </div>
        )}

        {zarezhda && (
          <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-brand-900/90 px-4 py-1.5 text-sm font-medium text-white shadow">
            {zarezhda}
          </div>
        )}

        {/* Карта / Сателит */}
        <div className="absolute left-3 top-3 flex overflow-hidden rounded-full border border-slate-200 bg-white text-sm font-semibold shadow">
          <button type="button" onClick={() => setSatelit(false)} className={`px-4 py-2 ${!satelit ? "bg-brand-900 text-white" : "text-brand-900"}`}>
            Карта
          </button>
          <button type="button" onClick={() => setSatelit(true)} className={`px-4 py-2 ${satelit ? "bg-brand-900 text-white" : "text-brand-900"}`}>
            Сателит
          </button>
        </div>

        {gotova && sloiParceli && zum < ZUM_PARCELI && zum >= 12 && (
          <div className="pointer-events-none absolute bottom-8 left-1/2 -translate-x-1/2 rounded-full bg-white/95 px-4 py-1.5 text-xs font-medium text-brand-900 shadow">
            Приближи още, за да видиш парцелите
          </div>
        )}

        <button
          type="button"
          onClick={() => setPanelOtvoren((x) => !x)}
          data-tur="karta-panel"
          className="absolute bottom-3 right-3 rounded-full bg-brand-900 px-4 py-2 text-sm font-semibold text-white shadow lg:hidden"
        >
          {panelOtvoren ? "Скрий панела" : `Панел · ${broi(broiNaNivo)} ${obyaviDuma(broiNaNivo)}`}
        </button>
      </div>

      {/* Панелът */}
      <aside
        ref={panelRef}
        data-tur="karta-panel"
        className={`${panelOtvoren ? "max-h-[48dvh]" : "max-h-0"} overflow-y-auto border-t border-slate-200 bg-white transition-[max-height] duration-300 lg:order-1 lg:max-h-none lg:w-[380px] lg:border-r lg:border-t-0`}
      >
        <div className="space-y-5 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl text-brand-900">Карта на имотите</h1>
              <p className="text-xs text-slate-500">
                {admin
                  ? "Админ изглед: с филтъра „само от собственици“."
                  : "Цъкни област или град. Приближи силно, за да видиш парцелите от кадастъра."}
              </p>
            </div>
            {admin && (
              <Link href="/admin" className="shrink-0 text-xs text-slate-500 underline underline-offset-2">
                Към админ
              </Link>
            )}
          </div>

          {/* Пътечка + брой */}
          <div className="rounded-2xl bg-brand-50 p-4">
            <nav className="flex flex-wrap items-center gap-1 text-sm">
              <Stapka aktivna={nivo.vid === "bg"} onClick={kamBG}>България</Stapka>
              {nivo.vid !== "bg" && (
                <>
                  <span className="text-slate-400">›</span>
                  <Stapka aktivna={nivo.vid === "oblast"} onClick={() => kamOblast(nivo.o)}>обл. {nivo.o}</Stapka>
                </>
              )}
              {(nivo.vid === "obshtina" || nivo.vid === "myasto") && (
                <>
                  <span className="text-slate-400">›</span>
                  <Stapka aktivna={nivo.vid === "obshtina"} onClick={() => kamObshtina(nivo.o, nivo.m)}>общ. {nivo.m}</Stapka>
                </>
              )}
              {nivo.vid === "myasto" && g && (
                <>
                  <span className="text-slate-400">›</span>
                  <Stapka aktivna>{g.v ? "с." : "гр."} {g.n}</Stapka>
                </>
              )}
            </nav>
            <p className="mt-2">
              <span className="font-display text-4xl lining-nums text-brand-900">{broi(broiNaNivo)}</span>{" "}
              <span className="text-slate-700">{obyaviDuma(broiNaNivo)} {zaglavieMyasto}</span>
            </p>
            <p className="mt-1 text-sm text-slate-600">{podskazka}</p>
          </div>

          {/* Търся имот: купувачът казва какво търси, собствениците му пишат. */}
          <section data-tur="karta-tarsya" className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4">
            <p className="font-semibold text-brand-900">Не намираш точния имот?</p>
            <p className="mt-1 text-sm text-slate-700">
              Напиши какво търсиш и къде. Собствениците с такъв имот ще ти пишат през сайта.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                href="/tarsya-imot/novo"
                className="rounded-full bg-brand-900 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
              >
                Търся имот
              </Link>
              <Link
                href="/tarsya-imot"
                className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-brand-900 hover:bg-slate-50"
              >
                Кой какво търси{tarsyatObshto > 0 ? ` (${broi(tarsyatObshto)})` : ""}
              </Link>
            </div>
          </section>

          {/* Избран парцел */}
          {parcel && (
            <section className="rounded-2xl border-2 border-accent-500 bg-accent-50 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-accent-700">Парцел от кадастъра</p>
                  <p className="text-xl font-semibold tabular-nums tracking-wide text-brand-900">{parcel.id}</p>
                  {parcel.plosht && <p className="text-sm text-slate-700">{broi(Math.round(parcel.plosht))} м² по кадастъра</p>}
                </div>
                <button type="button" onClick={() => setParcel(null)} className="rounded-full px-2 text-lg text-slate-500" aria-label="Затвори">
                  ×
                </button>
              </div>
              <div className="mt-3 rounded-xl bg-white p-3 text-sm">
                <p className="font-semibold text-brand-900">Данни от кадастъра</p>
                {kad === "zarezhda" && <p className="text-slate-500">Зареждам…</p>}
                {kad && typeof kad === "object" && (
                  <>
                    <dl className="mt-1 grid grid-cols-[auto,1fr] gap-x-3 gap-y-1">
                      {kad.ntp && (<><dt className="text-slate-500">Начин на ползване</dt><dd className="font-semibold text-brand-900">{kad.ntp}</dd></>)}
                      {kad.teritoriya && (<><dt className="text-slate-500">Вид територия</dt><dd className="text-brand-900">{kad.teritoriya}</dd></>)}
                      {kad.kategoriya && (<><dt className="text-slate-500">Категория</dt><dd className="text-brand-900">{kad.kategoriya}</dd></>)}
                      {kad.sobstvenost && (<><dt className="text-slate-500">Собственост</dt><dd className="text-brand-900">{kad.sobstvenost}</dd></>)}
                      {kad.plosht > 0 && (<><dt className="text-slate-500">Площ по документ</dt><dd className="text-brand-900">{kad.plosht.toLocaleString("bg-BG")} кв. м</dd></>)}
                    </dl>
                    <p className="mt-2 text-xs text-slate-500">Отворени данни на АГКК към {kad.data}. Без данни за собственици.</p>
                  </>
                )}
                {(kad === "nyama-zemlishte" || kad === "nyama-imot") && (
                  <p className="mt-1 text-slate-500">
                    {kad === "nyama-zemlishte"
                      ? "За това място още не сме заредили отворените данни."
                      : "Имотът не е в последните отворени данни."}{" "}
                    Можеш да го видиш в официалната карта: бутонът копира номера и я отваря.
                  </p>
                )}
                <a
                  href="https://kais.cadastre.bg/bg/Map"
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => navigator.clipboard?.writeText(parcel.id)}
                  className="mt-2 inline-block rounded-full border border-accent-600 px-3 py-1.5 font-semibold text-accent-700"
                >
                  Отвори в КАИС
                </a>
              </div>
              {sg && typeof sg === "object" && sg.sgradi.length > 0 && (
                <div className="mt-3 rounded-xl bg-white p-3 text-sm">
                  <p className="font-semibold text-brand-900">
                    Сгради в имота ({sg.sgradi.length})
                  </p>
                  <ul className="mt-1 space-y-2">
                    {sg.sgradi.map((b) => (
                      <li key={b.nomer} className="rounded-lg border border-slate-200">
                        <button
                          type="button"
                          onClick={() => setOtvorenaSgrada(otvorenaSgrada === b.nomer ? null : b.nomer)}
                          className="flex w-full items-start justify-between gap-2 px-2.5 py-2 text-left"
                        >
                          <span>
                            <span className="block font-semibold tabular-nums text-brand-900">Сграда {b.nomer.split(".").pop()}</span>
                            <span className="block text-xs text-slate-500">
                              {[b.vid, b.etazhi ? `${b.etazhi} ет.` : "", b.plosht ? `${b.plosht.toLocaleString("bg-BG")} кв. м застроена` : ""].filter(Boolean).join(" · ")}
                            </span>
                          </span>
                          {b.obekti.length > 0 && (
                            <span className="shrink-0 rounded-full bg-accent-500/15 px-2 py-0.5 text-xs font-semibold text-accent-700">
                              {b.obekti.length} обекта {otvorenaSgrada === b.nomer ? "▴" : "▾"}
                            </span>
                          )}
                        </button>
                        {otvorenaSgrada === b.nomer && (
                          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-2.5 py-1.5 text-xs">
                            <span className="text-slate-500">Идентификатор:</span>
                            <span className="font-semibold tabular-nums text-brand-900">{b.nomer}</span>
                            <button type="button" onClick={() => navigator.clipboard?.writeText(b.nomer)} className="text-accent-700 underline">
                              копирай
                            </button>
                            {sgradaGeo?.id === b.nomer && (
                              <span className="text-slate-500">
                                {sgradaGeo.ima ? "· очертана в оранжево на картата" : "· кадастърът няма очертание за нея"}
                              </span>
                            )}
                          </div>
                        )}
                        {otvorenaSgrada === b.nomer && b.obekti.length > 0 && (
                          <div className="max-h-72 overflow-y-auto border-t border-slate-100">
                            <table className="w-full text-xs">
                              <thead className="sticky top-0 bg-slate-50 text-left text-slate-500">
                                <tr>
                                  <th className="px-2 py-1 font-medium">Идентификатор</th>
                                  <th className="px-2 py-1 font-medium">Вид</th>
                                  <th className="px-2 py-1 font-medium">Ет.</th>
                                  <th className="px-2 py-1 text-right font-medium">кв. м</th>
                                </tr>
                              </thead>
                              <tbody>
                                {b.obekti.map((o) => (
                                  <tr
                                    key={o.nomer}
                                    onClick={() => {
                                      setIzbranObekt(izbranObekt === o.nomer ? null : o.nomer);
                                      navigator.clipboard?.writeText(o.nomer);
                                    }}
                                    className={`cursor-pointer border-t border-slate-100 align-top hover:bg-accent-500/10 ${izbranObekt === o.nomer ? "bg-red-50 font-semibold" : ""}`}
                                    title={["Натисни, за да го очертаеш на картата (копира и номера) " + o.nomer, o.vhod ? `вход ${o.vhod}` : "", o.sobstvenost].filter(Boolean).join(" · ")}
                                  >
                                    <td className="whitespace-nowrap px-2 py-1 tabular-nums text-brand-900">{o.nomer}</td>
                                    <td className="px-2 py-1 text-brand-900">{o.vid.replace(/^Самостоятелен обект в сграда за /, "").replace(/^Жилище, апартамент$/, "Апартамент")}</td>
                                    <td className="px-2 py-1 tabular-nums">{o.etazh}</td>
                                    <td className="px-2 py-1 text-right tabular-nums">{o.plosht ? o.plosht.toLocaleString("bg-BG") : ""}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                  {izbranObekt && obektGeo?.id === izbranObekt && (
                    <p className="mt-2 text-xs font-semibold text-red-700">
                      {obektGeo.ima ? `${izbranObekt} е очертан в червено на картата.` : `За ${izbranObekt} кадастърът няма очертание.`}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-slate-500">Натисни апартамент, за да го очертаеш. Сгради и самостоятелни обекти по отворените данни на АГКК към {sg.data}. Без собственици.</p>
                </div>
              )}
              <div className="mt-3 rounded-xl bg-white p-3 text-sm">
                <p className="font-semibold text-brand-900">Ток наблизо</p>
                {tok === "zarezhda" && <p className="text-slate-500">Търся в OpenStreetMap… (понякога отнема до половин минута)</p>}
                {tok === "greshka" && (
                  <p className="text-slate-500">
                    OpenStreetMap не отговори.{" "}
                    <button
                      type="button"
                      onClick={() => { setTokRez(null); setTokOpit((n) => n + 1); }}
                      className="font-semibold text-brand-700 underline"
                    >
                      Опитай пак
                    </button>
                  </p>
                )}
                {tok && typeof tok === "object" && (
                  <ul className="mt-1 space-y-1.5">
                    <Red tsvyat="bg-slate-400" ime="Най-близка къща" stoinost={tok.kashta} />
                    <Red tsvyat="bg-amber-500" ime="Най-близък стълб" stoinost={tok.stalb} />
                    <Red tsvyat="bg-red-600" ime="Най-близък трафопост" stoinost={tok.trafopost} />
                  </ul>
                )}
                <p className="mt-2 text-xs text-slate-500">
                  По OpenStreetMap, който не е пълен. Близка къща обикновено значи, че токът е наблизо. Присъединяването
                  се потвърждава само от електроразпределителното дружество.
                </p>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-sm">
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(parcel.id)}
                  className="rounded-full border border-accent-600 px-3 py-1.5 font-semibold text-accent-700"
                >
                  Копирай номера
                </button>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${parcel.centar.lat.toFixed(6)},${parcel.centar.lng.toFixed(6)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full border border-slate-300 px-3 py-1.5 font-semibold text-brand-900"
                >
                  Навигация до имота
                </a>
              </div>
            </section>
          )}

          {/* Обявите на мястото / списък с групите */}
          {nivo.vid === "myasto" ? (
            <section className="space-y-3">
              {g?.pr && (
                <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Това село още няма точни координати в базата, затова на картата стои приблизително, до центъра на общината.
                </p>
              )}
              {kvartaliNaMyastoto.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setKvartal(null)}
                    className={`rounded-full border px-3 py-1.5 text-sm ${kvartal === null ? "border-brand-900 bg-brand-900 font-semibold text-white" : "border-slate-200 text-brand-900"}`}
                  >
                    Всички квартали
                  </button>
                  {kvartaliNaMyastoto.slice(0, 40).map((k) => (
                    <button
                      key={k.k}
                      type="button"
                      onClick={() => setKvartal((x) => (x === k.k ? null : k.k))}
                      className={`rounded-full border px-3 py-1.5 text-sm ${kvartal === k.k ? "border-accent-600 bg-accent-500 font-semibold text-white" : "border-slate-200 text-brand-900"}`}
                    >
                      {k.ime} <span className="opacity-70">{broi(k.broi)}</span>
                    </button>
                  ))}
                </div>
              )}
              <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200">
                {pokazaniObyavi.slice(0, 200).map((o) => (
                  <li key={o.id}>
                    <a href={`/listings/${o.id}`} {...(admin ? { target: "_blank", rel: "noreferrer" } : {})} className="block px-3 py-2.5 hover:bg-brand-50">
                      <p className="line-clamp-2 text-sm font-medium text-brand-900">{o.t}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-600">
                        <span className="font-semibold text-slate-900">
                          {o.c ? evro(o.c) + (o.d === "rent" ? "/мес." : "") : "Цена по договаряне"}
                        </span>
                        {o.a ? <span>{broi(o.a)} м²</span> : null}
                        <span>{PROPERTY_TYPE_LABELS[o.p as PropertyType] ?? o.p}</span>
                        <span>{o.d === "rent" ? "Наем" : "Продажба"}</span>
                        {o.s && <span className="rounded-full bg-accent-100 px-2 py-0.5 font-semibold text-accent-800">От собственик</span>}
                        {o.la != null && <span className="text-accent-700">● на картата</span>}
                      </p>
                    </a>
                  </li>
                ))}
              </ul>
              {pokazaniObyavi.length > 200 && (
                <p className="mt-2 text-xs text-slate-500">Показани са първите 200. Стесни с филтрите.</p>
              )}
            </section>
          ) : (
            <section>
              <ul className="grid grid-cols-2 gap-2">
                {grupi.slice(0, 60).map((gr) => (
                  <li key={gr.kluch}>
                    <button
                      type="button"
                      onClick={() => natisniGrupa(gr.kluch)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-left text-sm hover:border-accent-500 hover:bg-accent-50"
                    >
                      <span className="truncate text-brand-900">{gr.ime}</span>
                      <span className="shrink-0 font-semibold text-accent-700">{broi(gr.broi)}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {!grupi.length && <p className="text-sm text-slate-500">Няма обяви с тези филтри.</p>}
            </section>
          )}

          {/* Филтри */}
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-brand-900">Какво да показва</h2>
            <div className="flex overflow-hidden rounded-full border border-slate-200 text-sm font-semibold">
              {([["vsichki", "Всички"], ["sale", "Продажби"], ["rent", "Наеми"]] as const).map(([k, t]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSdelka(k)}
                  className={`flex-1 py-2 ${sdelka === k ? "bg-brand-900 text-white" : "text-brand-900"}`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {vidoveNalichni.map(([v, n]) => {
                const on = vidove.has(v);
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() =>
                      setVidove((s) => {
                        const x = new Set(s);
                        if (x.has(v)) x.delete(v);
                        else x.add(v);
                        return x;
                      })
                    }
                    className={`rounded-full border px-3 py-1.5 text-sm ${on ? "border-accent-600 bg-accent-500 font-semibold text-white" : "border-slate-200 text-brand-900"}`}
                  >
                    {PROPERTY_TYPE_LABELS[v as PropertyType] ?? v} <span className="opacity-70">{broi(n)}</span>
                  </button>
                );
              })}
            </div>
            {admin && <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-accent-50 px-3 py-2.5 text-sm font-medium text-accent-800">
              <input type="checkbox" checked={samoSobstvenici} onChange={(e) => setSamoSobstvenici(e.target.checked)} className="h-4 w-4 accent-[#2bb98c]" />
              Само обяви, пуснати от собственици в сайта
            </label>}
          </section>

          {/* Слоеве */}
          <section className="space-y-2">
            <h2 className="text-sm font-semibold text-brand-900">Слоеве на картата</h2>
            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <input type="checkbox" checked={sloiParceli} onChange={(e) => setSloiParceli(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#2bb98c]" />
              <span>
                <b className="text-brand-900">Парцели от кадастъра.</b>{" "}
                <span className="text-slate-600">Виждат се при силно приближение. Цъкни парцел за номера и тока.</span>
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <input type="checkbox" checked={sloiTok} onChange={(e) => setSloiTok(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#2bb98c]" />
              <span>
                <b className="text-brand-900">Електромрежа.</b>{" "}
                <span className="text-slate-600">Стълбове, трафопостове и проводи при приближение.</span>
              </span>
            </label>
            {tarsyat.length > 0 && (
              <label className="flex cursor-pointer items-start gap-2 text-sm" data-tur="karta-tarsyat">
                <input type="checkbox" checked={sloiTarsyat} onChange={(e) => setSloiTarsyat(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#f59e0b]" />
                <span>
                  <b className="text-brand-900">Търсят имот ({broi(tarsyatObshto)}).</b>{" "}
                  <span className="text-slate-600">Оранжевите етикети казват колко души търсят в града или квартала. Цъкни, за да видиш какво търсят.</span>
                </span>
              </label>
            )}
            {sloiTok && (
              <ul className="ml-6 space-y-1 text-xs text-slate-600">
                <li className="flex items-center gap-2"><i className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500" /> стълб, ниско напрежение</li>
                <li className="flex items-center gap-2"><i className="inline-block h-3 w-3 rounded-full bg-red-600" /> трафопост</li>
                <li className="flex items-center gap-2"><i className="inline-block h-0.5 w-4 bg-red-600" /> далекопровод</li>
              </ul>
            )}
          </section>

          {/* Търсене */}
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-brand-900">Търси</h2>
            <form onSubmit={tarsiId} className="space-y-1" data-tur="karta-tarsi">
              <div className="flex gap-2">
                <input
                  value={idTarsene}
                  onChange={(e) => setIdTarsene(e.target.value)}
                  inputMode="decimal"
                  placeholder="Идентификатор, напр. 18277.1.233"
                  className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-base"
                />
                <button type="submit" className="rounded-xl bg-accent-500 px-4 font-semibold text-white">
                  Намери
                </button>
              </div>
              {idGreshka && <p className="text-xs text-red-700">{idGreshka}</p>}
            </form>
            <div>
              <input
                value={mestaTarsene}
                onChange={(e) => tarsiMyasto(e.target.value)}
                list="ak-mesta"
                placeholder="Област, община или село"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-base"
              />
              <datalist id="ak-mesta">
                {mesta.oblasti.map((o) => <option key={"o" + o} value={`област ${o}`} />)}
                {[...mesta.obshtini.keys()].map((k) => <option key={"m" + k} value={k} />)}
                {[...mesta.naseleni.keys()].map((k) => <option key={"g" + k} value={k} />)}
              </datalist>
            </div>
          </section>

          <p className="border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-500">
            Обявите без точен адрес стоят на мястото на селото или града си. Селата без координати в базата стоят приблизително (с пунктир). {danni.bezMyasto > 0 && `${broi(danni.bezMyasto)} обяви нямат населено място и не са на картата. `}
            Източници: Google (карта и сателит), АГКК (парцели), OpenStreetMap (ток и сгради), Natural Earth (области).
            Данните са от {new Date(danni.sabrani).toLocaleTimeString("bg-BG", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Sofia" })} ч. и се опресняват на 10 минути.
          </p>
        </div>
      </aside>
    </div>
  );
}

function Stapka({ children, aktivna, onClick }: { children: React.ReactNode; aktivna: boolean; onClick?: () => void }) {
  if (aktivna || !onClick) return <span className="font-semibold text-brand-900">{children}</span>;
  return (
    <button type="button" onClick={onClick} className="font-medium text-accent-700 underline underline-offset-2">
      {children}
    </button>
  );
}

function Red({ tsvyat, ime, stoinost }: { tsvyat: string; ime: string; stoinost?: number }) {
  return (
    <li className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-2 text-slate-700">
        <i className={`inline-block h-2.5 w-2.5 rounded-full ${tsvyat}`} /> {ime}
      </span>
      <b className="text-brand-900">{stoinost == null ? "няма в данните" : metri(stoinost)}</b>
    </li>
  );
}

"use client";

/**
 * „Провери имот лесно“ (ТЕСТ, само за админ).
 *
 * Собственикът въвежда идентификатора от кадастъра, а ние показваме имота
 * на картата, данните му от отворените данни на АГКК и кратка справка за
 * тежести. Справката за тежести тук е ПРИМЕРНА: истинската се вади ръчно от
 * Имотния регистър и се показва без лични данни.
 */

import { useEffect, useRef, useState } from "react";
import { zarediGoogle } from "./karta";
import {
  ID_RE,
  centarIGranici,
  kadastarZaParcel,
  parcelPoId,
  sgradaPoId,
  sgradiVParcel,
  type KadastarDanni,
  type Obekt,
  type Sgrada,
} from "./geo";

type Rezultat = {
  id: string;
  parcelId: string;
  geometry: GeoJSON.Geometry | null;
  sgradaGeo: GeoJSON.Geometry | null;
  ploshtKadastar: number | null;
  kad: KadastarDanni | "nyama-zemlishte" | "nyama-imot";
  sgrada: Sgrada | null;
  obekt: Obekt | null;
  sgradi: Sgrada[];
};

const PRIMER = "18277.1.233";

export function ProverkaImot({ kluch }: { kluch: string | null }) {
  const [id, setId] = useState("");
  const [zarezhda, setZarezhda] = useState(false);
  const [greshka, setGreshka] = useState<string | null>(null);
  const [rez, setRez] = useState<Rezultat | null>(null);

  async function proveri(e?: React.FormEvent, vavedeno?: string) {
    e?.preventDefault();
    const t = (vavedeno ?? id).trim().replace(/\s+/g, "");
    if (!ID_RE.test(t)) {
      setGreshka("Идентификаторът изглежда така: 18277.1.233 (за апартамент: 56784.502.123.1.15).");
      return;
    }
    setGreshka(null);
    setZarezhda(true);
    setRez(null);
    try {
      const chasti = t.split(".");
      const parcelId = chasti.slice(0, 3).join(".");
      const sgradaId = chasti.length >= 4 ? chasti.slice(0, 4).join(".") : null;
      const [fc, kad, sg, sgradaGeo] = await Promise.all([
        parcelPoId(parcelId).catch(() => null),
        kadastarZaParcel(parcelId),
        sgradiVParcel(parcelId),
        sgradaId ? sgradaPoId(sgradaId) : Promise.resolve(null),
      ]);
      const f = fc?.features?.[0];
      const sgradi = sg?.sgradi ?? [];
      const sgrada = chasti.length >= 4 ? sgradi.find((s) => s.nomer === chasti.slice(0, 4).join(".")) ?? null : null;
      const obekt = chasti.length === 5 && sgrada ? sgrada.obekti.find((o) => o.nomer === t) ?? null : null;
      if (!f && kad !== "nyama-zemlishte" && typeof kad !== "object") {
        setGreshka("Не намерих такъв имот в кадастъра. Провери номера.");
        return;
      }
      setRez({
        id: t,
        parcelId,
        geometry: (f?.geometry as GeoJSON.Geometry) ?? null,
        sgradaGeo,
        ploshtKadastar: (f?.properties as { areavalue?: number } | undefined)?.areavalue ?? null,
        kad,
        sgrada,
        obekt,
        sgradi,
      });
    } catch {
      setGreshka("Кадастърът не отговори. Опитай пак след малко.");
    } finally {
      setZarezhda(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <p className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
        ТЕСТ, вижда се само от админ
      </p>
      <h1 className="mt-3 font-display text-3xl text-brand-900">Провери имот лесно</h1>
      <p className="mt-2 max-w-2xl text-slate-600">
        Въведи идентификатора от кадастъра (от скицата или нотариалния акт). Показваме имота на картата, данните
        му от кадастъра и кратка справка за тежести, без лични данни.
      </p>

      <form onSubmit={proveri} className="mt-5 flex max-w-xl gap-2">
        <input
          value={id}
          onChange={(e) => setId(e.target.value)}
          placeholder="напр. 18277.1.233"
          inputMode="decimal"
          className="flex-1 rounded-xl border border-slate-300 px-4 py-3 text-lg tabular-nums focus:border-accent-600 focus:outline-none"
        />
        <button
          type="submit"
          disabled={zarezhda}
          className="rounded-xl bg-accent-600 px-5 py-3 font-semibold text-white disabled:opacity-60"
        >
          {zarezhda ? "Проверявам…" : "Провери"}
        </button>
      </form>
      {!rez && !zarezhda && (
        <button
          type="button"
          onClick={() => {
            setId(PRIMER);
            proveri(undefined, PRIMER);
          }}
          className="mt-2 text-sm text-accent-700 underline"
        >
          Пробвай с {PRIMER}
        </button>
      )}
      {greshka && <p className="mt-3 text-sm text-red-700">{greshka}</p>}

      {rez && <Spravka rez={rez} kluch={kluch} />}

      <IdeyaZnachka />
    </div>
  );
}

function Spravka({ rez, kluch }: { rez: Rezultat; kluch: string | null }) {
  const kad = typeof rez.kad === "object" ? rez.kad : null;
  const dnes = new Date().toLocaleDateString("bg-BG");
  return (
    <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-accent-700">Паспорт на имота</p>
          <p className="text-2xl font-semibold tabular-nums tracking-wide text-brand-900">{rez.id}</p>
        </div>
        <span className="rounded-full bg-accent-600 px-3 py-1 text-sm font-semibold text-white">✓ Проверен имот</span>
      </div>

      <div className="grid gap-0 md:grid-cols-2">
        <MalkaKarta geometry={rez.geometry} sgradaGeo={rez.sgradaGeo} kluch={kluch} />
        <div className="space-y-4 p-5 text-sm">
          <div>
            <p className="font-semibold text-brand-900">
              {rez.obekt ? "Самостоятелен обект (апартамент)" : "Данни от кадастъра"}
            </p>
            {rez.id.split(".").length === 5 && !rez.obekt && (
              <p className="mt-1 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600">
                {rez.sgradi.length
                  ? "Не намерих този апартамент в данните за сградата. Показвам парцела, в който е."
                  : "Данните за апартаментите в това място още не са заредени. Показвам парцела, в който е."}
              </p>
            )}
            {kad ? (
              <dl className="mt-2 grid grid-cols-[auto,1fr] gap-x-4 gap-y-1.5">
                {rez.obekt ? (
                  <>
                    <Red ime="Обект" st={rez.obekt.vid} />
                    <Red ime="Площ" st={rez.obekt.plosht ? `${rez.obekt.plosht.toLocaleString("bg-BG")} кв. м` : ""} />
                    <Red ime="Етаж" st={rez.obekt.etazh} />
                    <Red ime="Вход" st={rez.obekt.vhod} />
                    <Red ime="Собственост" st={rez.obekt.sobstvenost} />
                    <Red ime="Сграда" st={rez.sgrada ? [rez.sgrada.vid, rez.sgrada.etazhi ? `${rez.sgrada.etazhi} ет.` : ""].filter(Boolean).join(", ") : ""} />
                    <Red ime="Поземлен имот" st={`${rez.parcelId}, ${kad.ntp || kad.teritoriya}`} />
                  </>
                ) : (
                  <>
                    <Red ime="Площ" st={(kad.plosht || rez.ploshtKadastar) ? `${(kad.plosht || rez.ploshtKadastar || 0).toLocaleString("bg-BG")} кв. м` : ""} />
                    <Red ime="Начин на ползване" st={kad.ntp} />
                    <Red ime="Вид територия" st={kad.teritoriya} />
                    <Red ime="Категория" st={kad.kategoriya} />
                    <Red ime="Собственост" st={kad.sobstvenost} />
                    <Red ime="Сгради" st={rez.sgradi.length ? `${rez.sgradi.length}` : ""} />
                  </>
                )}
              </dl>
            ) : (
              <p className="mt-1 text-slate-500">
                {rez.kad === "nyama-zemlishte"
                  ? "За това място още не сме заредили данните (засега е само област Пловдив)."
                  : "Имотът не е в последните отворени данни на АГКК."}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-brand-900">Тежести и история</p>
              <span className="rounded-full bg-amber-200 px-2 py-0.5 text-[11px] font-bold uppercase text-amber-900">
                Пример
              </span>
            </div>
            <ul className="mt-2 space-y-1.5 text-brand-900">
              <li>
                <b>Възбрана:</b> няма
              </li>
              <li>
                <b>Ипотека:</b> 1 бр., в полза на банка, двама длъжници, вписана 2019 г.
              </li>
              <li>
                <b>Придобит:</b> 2015 г., с покупко-продажба
              </li>
              <li>
                <b>Собственици:</b> 2, по 1/2 идеална част
              </li>
            </ul>
            <p className="mt-2 text-xs text-amber-900">
              Измислени стойности, само за да се види как изглежда. Истинската справка се вади от Имотния регистър и
              се показва без имена, ЕГН и адреси.
            </p>
          </div>

          <p className="text-xs text-slate-500">
            Проверено на {dnes}. Кадастър: отворени данни на АГКК{kad ? ` към ${kad.data}` : ""}.
          </p>
        </div>
      </div>
    </section>
  );
}

function Red({ ime, st }: { ime: string; st: string }) {
  if (!st) return null;
  return (
    <>
      <dt className="text-slate-500">{ime}</dt>
      <dd className="font-medium text-brand-900">{st}</dd>
    </>
  );
}

function MalkaKarta({
  geometry,
  sgradaGeo,
  kluch,
}: {
  geometry: GeoJSON.Geometry | null;
  sgradaGeo: GeoJSON.Geometry | null;
  kluch: string | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [problem, setProblem] = useState(!kluch ? "Няма ключ за Google Maps." : null);

  useEffect(() => {
    if (!kluch || !ref.current || !geometry) return;
    let mahnato = false;
    zarediGoogle(kluch)
      .then(() => {
        if (mahnato || !ref.current) return;
        const g = centarIGranici(sgradaGeo ?? geometry);
        const map = new google.maps.Map(ref.current, {
          center: g?.centar ?? { lat: 42.7, lng: 25.3 },
          zoom: 18,
          mapTypeId: "hybrid",
          disableDefaultUI: true,
          zoomControl: true,
          gestureHandling: "cooperative",
        });
        map.data.addGeoJson({ type: "Feature", properties: { vid: "parcel" }, geometry });
        if (sgradaGeo) map.data.addGeoJson({ type: "Feature", properties: { vid: "sgrada" }, geometry: sgradaGeo });
        map.data.setStyle((f) =>
          f.getProperty("vid") === "sgrada"
            ? { fillColor: "#f59e0b", fillOpacity: 0.45, strokeColor: "#f59e0b", strokeWeight: 3, zIndex: 2 }
            : sgradaGeo
              ? { fillOpacity: 0, strokeColor: "#ffffff", strokeOpacity: 0.7, strokeWeight: 1.5, zIndex: 1 }
              : { fillColor: "#22c55e", fillOpacity: 0.25, strokeColor: "#22c55e", strokeWeight: 3 },
        );
        if (g) map.fitBounds({ west: g.w, south: g.s, east: g.e, north: g.n }, 40);
      })
      .catch(() => setProblem("Картата не се зареди."));
    return () => {
      mahnato = true;
    };
  }, [geometry, sgradaGeo, kluch]);

  if (!geometry || problem) {
    return (
      <div className="flex min-h-64 items-center justify-center bg-slate-100 p-6 text-center text-sm text-slate-500">
        {problem ?? "Няма очертание в кадастъра за този имот."}
      </div>
    );
  }
  return <div ref={ref} className="min-h-80 w-full bg-slate-100" />;
}

function IdeyaZnachka() {
  return (
    <section className="mt-10 rounded-2xl border border-dashed border-slate-300 p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Как ще изглежда в обявите (идея)</p>
      <div className="mt-3 flex flex-wrap items-center gap-6">
        <div className="w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="relative h-32 bg-gradient-to-br from-slate-200 to-slate-300">
            <span className="absolute left-2 top-2 rounded-full bg-accent-600 px-2 py-0.5 text-xs font-semibold text-white">
              ✓ Проверен имот
            </span>
          </div>
          <div className="p-3 text-sm">
            <p className="font-semibold text-brand-900">Парцел, с. Гълъбово</p>
            <p className="text-slate-500">1189 кв. м · 25 000 €</p>
          </div>
        </div>
        <label className="flex items-center gap-2 rounded-xl bg-accent-500/10 px-4 py-3 text-sm text-brand-900">
          <input type="checkbox" defaultChecked className="h-4 w-4 accent-accent-600" />
          Само проверени имоти
        </label>
        <p className="max-w-xs text-sm text-slate-600">
          Платена добавка за собственика: проверява имота си, обявата получава значка и излиза във филтъра за
          проверени имоти. Цената още не е решена.
        </p>
      </div>
    </section>
  );
}

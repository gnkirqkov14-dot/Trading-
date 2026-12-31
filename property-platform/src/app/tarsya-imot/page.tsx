import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { statusNaPosetitelya } from "@/lib/status-abonat";
import { TarseneKartaView } from "@/components/tarsene-karta";
import { Tur } from "@/components/tur";
import { PRIMERNI_TARSENIYA, primerniBroevi, primerRazreshen } from "@/lib/tarseniya-primeri";
import { DEAL_TYPE_LABELS, PROPERTY_TYPE_LABELS } from "@/lib/listing-labels";
import {
  tarsyatBroy,
  VIDOVE_ZA_TARSENE,
  type TarseneKarta,
} from "@/lib/tarseniya";
import type { ListingDealType, PropertyType } from "@/lib/types/database";

export const metadata: Metadata = {
  title: "Търся имот — кой какво търси",
  description:
    "Хора, които търсят имот в твоя квартал. Ако имаш такъв имот, предложи им го директно, без посредник.",
};

type SearchParams = { grad?: string; kvartal?: string; vid?: string; imot?: string; stai?: string; primer?: string };

const UUID = /^[0-9a-f-]{36}$/i;

export default async function TarsyaImotPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const grad = sp.grad && UUID.test(sp.grad) ? sp.grad : null;
  const kvartalParam = sp.kvartal && UUID.test(sp.kvartal) ? sp.kvartal : null;
  const vid: ListingDealType | null =
    sp.vid === "sale" || sp.vid === "rent" ? sp.vid : null;
  const imot = VIDOVE_ZA_TARSENE.includes(sp.imot as PropertyType)
    ? (sp.imot as PropertyType)
    : null;
  // Колко стаи има имотът на продавача: показваме търсенията, на които
  // той пасва (искат поне толкова стаи или не са казали).
  const staiN = Number(sp.stai);
  const stai = Number.isInteger(staiN) && staiN >= 1 && staiN <= 6 ? staiN : null;

  // Само в preview: примерни търсения, за да се види страницата.
  const primer = sp.primer === "1" && primerRazreshen();
  const { user: istinski } = await statusNaPosetitelya();
  const user = primer ? true : istinski;
  const supabase = await createClient();

  const { data: broyki } = primer
    ? { data: primerniBroevi() }
    : await supabase.rpc("tarseniya_po_kvartali", { p_city: null });
  // Квартал от друг град (сменен град във формата) не важи.
  const kvartal =
    kvartalParam && (broyki ?? []).some((r) => r.kvartal_id === kvartalParam && r.city_id === grad)
      ? kvartalParam
      : null;
  const spisak = primer
    ? {
        data: PRIMERNI_TARSENIYA.filter(
          (t) =>
            (!grad || t.city_id === grad) &&
            (!kvartal || t.kvartali.some((k) => k.id === kvartal)) &&
            (!vid || t.vid_sdelka === vid) &&
            (!imot || t.vid_imot === imot),
        ),
      }
    : user
    ? await supabase.rpc("tarseniya_spisak", {
        p_city: grad,
        p_kvartal: kvartal,
        p_vid_sdelka: vid,
        p_vid_imot: imot,
        p_limit: 200,
      })
    : { data: null };

  const redove = broyki ?? [];
  // Градовете с търсения (за падащото меню) и общия брой.
  const gradove = new Map<string, { grad: string; broy: number }>();
  for (const r of redove) {
    const g = gradove.get(r.city_id) ?? { grad: r.grad, broy: 0 };
    g.broy += Number(r.broy);
    gradove.set(r.city_id, g);
  }
  const kvartaliNaGrada = redove.filter(
    (r) => r.kvartal_id && (!grad || r.city_id === grad),
  );
  const tarseniya = ((spisak.data ?? []) as TarseneKarta[]).filter(
    (t) => stai === null || t.stai_ot == null || t.stai_ot <= stai,
  );
  const filtar = !!(grad || kvartal || vid || imot || stai);

  function link(p: Partial<SearchParams>) {
    const q = new URLSearchParams();
    const all = {
      grad: grad ?? undefined,
      kvartal: kvartal ?? undefined,
      vid: vid ?? undefined,
      imot: imot ?? undefined,
      stai: stai ? String(stai) : undefined,
      primer: primer ? "1" : undefined,
      ...p,
    };
    for (const [k, v] of Object.entries(all)) if (v) q.set(k, v);
    const s = q.toString();
    return s ? `/tarsya-imot?${s}` : "/tarsya-imot";
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Tur id="tarsya-imot" />
      {primer && (
        <p className="mb-6 rounded-xl border-2 border-amber-400 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
          Пример за преглед: търсенията по-долу са измислени и ги няма на истинския сайт.
        </p>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-bold text-slate-900">Търся имот: кой какво търси</h1>
          <p className="mt-2 text-slate-600">
            Хора, които търсят да купят или наемат имот. Ако имаш точно такъв,
            предложи им го директно. Без посредник, без комисионна.
          </p>
        </div>
        <Link
          data-tur="tarsya-novo"
          href={user ? "/tarsya-imot/novo" : "/register?redirectTo=/tarsya-imot/novo"}
          className="shrink-0 self-start rounded-full bg-slate-900 px-5 py-3 font-bold text-white hover:bg-slate-700 sm:self-auto"
        >
          Публикувай какво търсиш
        </Link>
      </div>

      {kvartaliNaGrada.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
            Къде търсят
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {kvartaliNaGrada.slice(0, 40).map((r) => (
              <Link
                key={`${r.city_id}-${r.kvartal_id}`}
                href={user ? link({ grad: r.city_id, kvartal: r.kvartal_id! }) : "/register?redirectTo=/tarsya-imot"}
                className={`rounded-full border px-3 py-1.5 text-sm transition ${
                  kvartal === r.kvartal_id
                    ? "border-accent-600 bg-accent-50 text-accent-800"
                    : "border-slate-200 bg-white text-slate-700 hover:border-accent-300"
                }`}
              >
                <span className="font-semibold">{r.kvartal}</span>
                {!grad && <span className="text-slate-400">, {r.grad}</span>}{" "}
                <span className="text-accent-700">· {tarsyatBroy(Number(r.broy))}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {!user ? (
        <div className="mt-10 rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
          <p className="text-lg font-bold text-slate-900">
            {redove.length > 0
              ? "Виж какво точно търсят и предложи имота си"
              : "Търсенията се виждат след регистрация"}
          </p>
          <p className="mt-2 text-slate-600">
            Търсенията са видими само за регистрирани потребители.
            Регистрацията е безплатна.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              href="/register?redirectTo=/tarsya-imot"
              className="rounded-full bg-slate-900 px-5 py-2.5 font-bold text-white hover:bg-slate-700"
            >
              Регистрирай се безплатно
            </Link>
            <Link
              href="/login?redirectTo=/tarsya-imot"
              className="rounded-full px-5 py-2.5 font-semibold text-slate-700 hover:bg-slate-100"
            >
              Вход
            </Link>
          </div>
        </div>
      ) : (
        <>
          <form
            action="/tarsya-imot"
            className="mt-8 flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4"
          >
            {primer && <input type="hidden" name="primer" value="1" />}
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-slate-600">Град / село</span>
              <select name="grad" defaultValue={grad ?? ""} className="rounded-lg border border-slate-300 px-3 py-2">
                <option value="">Навсякъде</option>
                {[...gradove.entries()]
                  .sort((a, b) => b[1].broy - a[1].broy)
                  .map(([id, g]) => (
                    <option key={id} value={id}>
                      {g.grad} ({g.broy})
                    </option>
                  ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-slate-600">Сделка</span>
              <select name="vid" defaultValue={vid ?? ""} className="rounded-lg border border-slate-300 px-3 py-2">
                <option value="">Покупка и наем</option>
                <option value="sale">Покупка</option>
                <option value="rent">{DEAL_TYPE_LABELS.rent}</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-slate-600">Вид имот</span>
              <select name="imot" defaultValue={imot ?? ""} className="rounded-lg border border-slate-300 px-3 py-2">
                <option value="">Всички</option>
                {VIDOVE_ZA_TARSENE.map((v) => (
                  <option key={v} value={v}>
                    {PROPERTY_TYPE_LABELS[v]}
                  </option>
                ))}
              </select>
            </label>
            {grad && kvartaliNaGrada.length > 0 && (
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium text-slate-600">Квартал</span>
                <select name="kvartal" defaultValue={kvartal ?? ""} className="rounded-lg border border-slate-300 px-3 py-2">
                  <option value="">Всички квартали</option>
                  {kvartaliNaGrada.map((r) => (
                    <option key={r.kvartal_id} value={r.kvartal_id!}>
                      {r.kvartal} ({Number(r.broy)})
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-slate-600">Моят имот има</span>
              <select name="stai" defaultValue={stai ? String(stai) : ""} className="rounded-lg border border-slate-300 px-3 py-2">
                <option value="">Без значение</option>
                <option value="1">1 стая</option>
                <option value="2">2 стаи (двустаен)</option>
                <option value="3">3 стаи (тристаен)</option>
                <option value="4">4 стаи (четиристаен)</option>
                <option value="5">5 и повече стаи</option>
              </select>
            </label>
            <button className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700">
              Покажи
            </button>
            {filtar && (
              <Link href={primer ? "/tarsya-imot?primer=1" : "/tarsya-imot"} className="px-2 py-2 text-sm text-slate-500 hover:underline">
                Изчисти
              </Link>
            )}
            <Link href="/tarsya-imot/moi" className="ml-auto px-2 py-2 text-sm font-semibold text-accent-700 hover:underline">
              Моите търсения
            </Link>
          </form>

          <p className="mt-6 text-lg font-semibold text-slate-900">
            {tarseniya.length === 0
              ? filtar
                ? "Няма търсения по тези филтри."
                : "Още няма търсения."
              : `${tarseniya.length} ${tarseniya.length === 1 ? "търсене" : "търсения"}${filtar ? " по тези филтри" : ""}`}
          </p>
          {tarseniya.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
              Още няма търсения тук. Ако ти търсиш имот, публикувай какво
              търсиш и собствениците ще ти пишат.
            </p>
          ) : (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {tarseniya.map((t) => (
                <TarseneKartaView key={t.id} t={t} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

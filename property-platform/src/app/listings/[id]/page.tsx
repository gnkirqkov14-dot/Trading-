import { jsonLdZaScript } from "@/lib/json-ld";
import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { cleanListingDescription } from "@/lib/listing-description";
import {
  KOLONI_BEZ_KONTAKTI,
  imaKontakti,
  type OtgovorKontakti,
} from "@/lib/listing-koloni";
import { notifyAdminOfSignup } from "@/lib/notify-signup";
import { ReportAgencyButton } from "@/components/report-agency-button";
import { PhoneLink } from "@/components/phone-link";
import { TelefonSProverka } from "@/components/telefon-s-proverka";
import { telefonNaObyava, telefonSProverka } from "@/lib/telefon";
import { vizhdaKontakti } from "@/lib/abonament";
import {
  ABONAMENT_PARVI_MESEC,
} from "@/lib/stripe";
import { AbonamentOferta } from "@/components/abonament-oferta";
import { PLASHTANIYA_SPRENI } from "@/lib/abonament-cena";
import { FuniyaKutiya } from "@/components/funiya";
import { PixelEvent } from "@/components/pixel-event";
import { ListingGallery } from "@/components/listing-gallery";
import { ListingMap } from "@/components/listing-map";
import {
  PredlozhiCena,
  type MoetoPredlozhenie,
} from "@/components/predlozhi-cena";
import {
  DEAL_TYPE_LABELS,
  PROPERTY_TYPE_LABELS,
  STATUS_LABELS,
  constructionLabel,
  formatPrice,
  cenaNaKvm,
} from "@/lib/listing-labels";
import type {
  ConstructionStage,
  ListingDealType,
  ListingStatus,
  PropertyType,
} from "@/lib/types/database";

type ListingDetail = {
  id: string;
  user_id: string;
  created_at: string;
  type: ListingDealType;
  property_type: PropertyType;
  price: number | null;
  area_sqm: number;
  rooms: number | null;
  floor: number | null;
  year_built: number | null;
  heating: string | null;
  has_parking: boolean | null;
  has_elevator: boolean | null;
  has_terrace: boolean | null;
  is_furnished: boolean | null;
  title: string;
  status: ListingStatus;
  project_name: string | null;
  construction_stage: ConstructionStage | null;
  completion_year: number | null;
  cities: { name: string } | null;
  neighborhoods: { name: string } | null;
  listing_photos: { url: string; position: number }[];
  listing_videos: { url: string }[];
};

// `cache`: заглавието на страницата и самата страница искат една и съща
// обява; така тя се чете от базата веднъж на отваряне, не два пъти.
const getListing = cache(async (id: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("listings")
    .select(
      `${KOLONI_BEZ_KONTAKTI}, cities(name), neighborhoods(name), listing_photos(url, position), listing_videos(url)`,
    )
    .eq("id", id)
    .maybeSingle();

  return data as unknown as ListingDetail | null;
});

// Публичната част: описанието (за всички, вкл. Google) и дали обявата е
// внесена от imot.bg. Внесените не се показват в Google — копие са на
// оригинала там. При грешка (напр. миграцията още не е пусната) връща
// null и страницата се държи както преди.
type Publichno = { description: string | null; vnesena: boolean };
const getPublichno = cache(async (id: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("obyava_publichno", { p_id: id });
  if (error) return null;
  return (data as Publichno | null) ?? null;
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const [listing, publichno] = await Promise.all([
    getListing(id),
    getPublichno(id),
  ]);
  if (!listing) return { title: "Обява" };

  const location = [listing.neighborhoods?.name, listing.cities?.name]
    .filter(Boolean)
    .join(", ");
  const kind = `${PROPERTY_TYPE_LABELS[listing.property_type]} ${listing.type === "rent" ? "под наем" : "за продажба"}`;
  const description = `${kind}${location ? ` в ${location}` : ""}: ${listing.area_sqm} м²${listing.rooms ? `, ${listing.rooms} стаи` : ""}, ${formatPrice(listing.price)}. Директно от собственика или строителя — без агенция и без комисиона.`;
  // По-добро CTR в резултатите от търсене — цена/локация направо в
  // заглавието, не само в описанието. Внесените от imot.bg заглавия вече
  // носят цената („… - 95 кв.м / 291 660 €, ФИРМА“) — тях не ги
  // удвояваме.
  const seoTitle = listing.title.includes("€")
    ? listing.title
    : `${listing.title} — ${formatPrice(listing.price)}${location ? `, ${location}` : ""}`;
  const coverPhoto = [...listing.listing_photos].sort(
    (a, b) => a.position - b.position,
  )[0];

  return {
    title: seoTitle,
    description,
    alternates: { canonical: `/listings/${id}` },
    // Изтекла или спряна обява остава отворена за хората с линка, но не
    // бива да стои в Google като актуална оферта.
    // Внесените от imot.bg също: Google показва оригинала, а хиляди копия
    // смъкват оценката на целия сайт.
    ...(listing.status !== "active" || publichno?.vnesena
      ? { robots: { index: false, follow: true } }
      : {}),
    openGraph: {
      title: seoTitle,
      description,
      // Ключът се пропуска изцяло (не се задава на undefined), за да не
      // пречи на fallback-а към root `opengraph-image.tsx`, когато няма
      // корица.
      ...(coverPhoto ? { images: [coverPhoto.url] } : {}),
    },
  };
}

export default async function ListingDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  // `?published=1` слага `createListing` при пренасочването след
  // успешно публикуване — само тогава се праща `Lead` към Meta Pixel.
  // `?registered=1` слага `signUp`, когато новият потребител идва от стената.
  searchParams: Promise<{ published?: string; registered?: string }>;
}) {
  const { id } = await params;
  const { published, registered } = await searchParams;
  const supabase = await createClient();
  // Обявата и влезлият потребител не зависят един от друг: питаме заедно.
  const [
    listing,
    {
      data: { user },
    },
    publichno,
  ] = await Promise.all([
    getListing(id),
    supabase.auth.getUser(),
    getPublichno(id),
  ]);

  if (!listing) {
    notFound();
  }

  if (user) after(() => notifyAdminOfSignup(supabase));

  const isOwner = user?.id === listing.user_id;

  if (!isOwner) {
    // Не броим собствените прегледи на обявата от собственика ѝ. Броячът
    // иска тайния низ на сървъра, за да не може да се надува отвън; без
    // него (локално и в preview) прегледът не се брои.
    const taen = process.env.REMINDERS_DB_SECRET;
    if (taen) {
      // След като страницата е пратена: посетителят не чака брояча.
      after(async () => {
        await supabase.rpc("pregled_na_obyava_srv", {
          p_secret: taen,
          p_listing_id: listing.id,
        });
      });
    }
  }

  // Пълни детайли (снимки, описание, точен квартал) — нужна е регистрация
  // с телефон. Точният адрес, картата, телефонът, името на собственика и
  // писането до него са само за абонати (и за собственика и админа). Виж „Абонамент (Stripe)“ в CLAUDE.md.
  // Обява на админа е внесена или пусната от името на собственик: там
  // няма кой да отговори на съобщение, затова се звъни на телефона.
  const [
    { data: viewer },
    sKontakti,
    { data: naAdmin },
    { data: moeRed },
    { data: priemaPredlozheniya },
  ] = await Promise.all([
      user
        ? supabase.from("profiles").select("phone").eq("id", user.id).single()
        : { data: null },
      user ? vizhdaKontakti(supabase, user.id, listing.user_id) : false,
      supabase.rpc("obyava_e_na_admin", { p_listing: listing.id }),
      // „Предложи цена“: последното предложение на този човек по обявата.
      user && !isOwner
        ? supabase
            .from("predlozheniya_cena")
            .select("id, cena, status")
            .eq("listing_id", listing.id)
            .eq("ot_user_id", user.id)
            .neq("status", "ottegleno")
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle()
        : { data: null },
      // Собственикът може да е изключил предложенията от профила си.
      isOwner
        ? { data: false }
        : supabase.rpc("priema_predlozheniya", { p_user: listing.user_id }),
    ]);
  const moePredlozhenie: MoetoPredlozhenie = moeRed
    ? { id: moeRed.id, cena: Number(moeRed.cena), status: moeRed.status }
    : null;
  // Името на собственика не се праща към браузъра без абонамент.
  const { data: imeNaSobstvenika } =
    user && sKontakti
      ? await supabase.rpc("ime_na_profil", { p_id: listing.user_id })
      : { data: null };
  const needsPhone = sKontakti && !isOwner && !viewer?.phone;
  // Без абонамент обявата се вижда повърхностно: заглавие, цена, град,
  // основни факти и първата снимка. Описанието и останалите снимки не се
  // теглят изобщо — не стигат до браузъра. Базата също не ги дава
  // (`obyava_kontakti` връща null без абонамент).
  const { data: otgovor } =
    user && sKontakti && !needsPhone
      ? await supabase.rpc("obyava_kontakti", { p_id: listing.id })
      : { data: null };
  const kontakti = otgovor as OtgovorKontakti;
  const detayli = imaKontakti(kontakti) ? kontakti : null;
  // 21.12.2026 (SEO): описанието се вижда и без вход — Google вижда
  // страницата като гост и без него броеше обявата за празна.
  const description = cleanListingDescription(
    detayli?.description ?? publichno?.description,
  );
  // Телефонът: на чужда обява стои зад „Покажи телефона“ + „не съм робот“
  // (ако проверката е настроена). Иначе идва направо от сървъра.
  const telefonZadProverka =
    Boolean(detayli) && sKontakti && !isOwner && telefonSProverka();
  const telefon =
    detayli && sKontakti && !telefonZadProverka
      ? ((await telefonNaObyava(supabase, listing.id)) ?? detayli.phone ?? null)
      : null;
  const prezLimit = kontakti !== null && !detayli;

  const photos = [...listing.listing_photos].sort(
    (a, b) => a.position - b.position,
  );
  // Всички снимки, кварталът и фактите са за всички (SEO, 21.12.2026).
  // След регистрация остават само адресът, картата, телефонът и името.
  const visiblePhotos = photos;
  const location =
    [listing.neighborhoods?.name, listing.cities?.name]
      .filter(Boolean)
      .join(", ") || null;
  const video = listing.listing_videos[0];
  const stageLabel = constructionLabel(
    listing.construction_stage,
    listing.completion_year,
  );

  const facts: [string, string][] = [
    ["Тип имот", PROPERTY_TYPE_LABELS[listing.property_type]],
    ["Сделка", DEAL_TYPE_LABELS[listing.type]],
    ["Кв.м", `${listing.area_sqm} м²`],
  ];
  if (listing.rooms) facts.push(["Стаи", String(listing.rooms)]);

  {
    if (listing.floor !== null) facts.push(["Етаж", String(listing.floor)]);
    if (listing.year_built)
      facts.push(["Година на строеж", String(listing.year_built)]);
    if (listing.heating) facts.push(["Отопление", listing.heating]);
    // null = собственикът/вносът не го е посочил — не го представяме като „Не“.
    const daNe = (v: boolean | null, da = "Да", ne = "Не") =>
      v === null ? "Не е посочено" : v ? da : ne;
    facts.push(["Паркинг", daNe(listing.has_parking)]);
    facts.push(["Асансьор", daNe(listing.has_elevator)]);
    facts.push(["Тераса", daNe(listing.has_terrace)]);
    facts.push([
      "Обзавеждане",
      daNe(listing.is_furnished, "Обзаведен", "Необзаведен"),
    ]);
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://imotpoint.com";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    name: listing.title,
    // Google иска structured data да съвпада с видимото на страницата.
    // Описанието и снимките се виждат и без вход, затова са и тук.
    description: description || undefined,
    url: `${siteUrl}/listings/${listing.id}`,
    datePosted: listing.created_at,
    image: visiblePhotos.map((photo) => photo.url),
    address: listing.cities?.name
      ? {
          "@type": "PostalAddress",
          addressLocality: listing.cities.name,
          addressCountry: "BG",
        }
      : undefined,
    offers: {
      "@type": "Offer",
      ...(listing.price === null ? {} : { price: listing.price, priceCurrency: "EUR" }),
      availability:
        listing.status === "active"
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
    },
  };

  const naKvm = cenaNaKvm(listing.price, listing.area_sqm);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      {registered === "1" && <PixelEvent name="CompleteRegistration" />}

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdZaScript(jsonLd) }}
      />

      {/* Meta Pixel: разглеждане на имот. Праща се id, тип сделка,
          град и цена — нищо лично. Виж `lib/fpixel.ts`. */}
      <PixelEvent
        name="ViewContent"
        params={{
          content_type: "product",
          content_ids: [listing.id],
          content_name: listing.title,
          content_category: DEAL_TYPE_LABELS[listing.type],
          ...(listing.cities?.name ? { city: listing.cities.name } : {}),
          ...(listing.price === null ? {} : { value: listing.price, currency: "EUR" }),
        }}
      />
      {/* Собственикът току-що е публикувал тази обява (пренасочване от
          `createListing` с `?published=1`).

          ⚠️ Нарочно НЕ е `Lead` — `Lead` е запазено за контакт с
          обявителя (виж `components/phone-link.tsx`). Ако и двете са
          `Lead`, в Events Manager се смесват двете съвсем различни
          публики: тези, които търсят имот, и тези, които предлагат. */}
      {published === "1" && isOwner && (
        <PixelEvent
          name="SubmitApplication"
          params={{
            content_type: "product",
            content_ids: [listing.id],
            content_category: DEAL_TYPE_LABELS[listing.type],
            ...(listing.price === null ? {} : { value: listing.price, currency: "EUR" }),
          }}
        />
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        {listing.status !== "active" && (
          <p className="inline-block rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-800">
            {STATUS_LABELS[listing.status]}
          </p>
        )}
        {stageLabel && (
          <p className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-sm font-medium text-emerald-800">
            {stageLabel}
          </p>
        )}
      </div>

      <h1 className="text-2xl font-semibold text-slate-900">
        {listing.title}
      </h1>
      {location && <p className="mt-1 text-slate-500">{location}</p>}
      {listing.project_name && (
        <p className="mt-1 text-slate-500">
          Комплекс{" "}
          <span className="font-medium text-slate-900">
            {listing.project_name}
          </span>
        </p>
      )}

      <p className="mt-4 text-3xl font-bold text-slate-900">
        {formatPrice(listing.price)}
        {listing.price !== null && listing.type === "rent" && (
          <span className="text-lg font-normal text-slate-500">/мес.</span>
        )}
        {naKvm && (
          <span className="ml-2 text-lg font-normal text-slate-500">
            ({naKvm})
          </span>
        )}
      </p>

      {!isOwner && listing.status === "active" && priemaPredlozheniya !== false && (
        <div className="mt-4">
          <PredlozhiCena
            listingId={listing.id}
            iskanaCena={listing.price}
            naem={listing.type === "rent"}
            vlyazal={Boolean(user)}
            imaTelefon={Boolean(viewer?.phone)}
            moe={moePredlozhenie}
          />
        </div>
      )}

      <ListingGallery photos={visiblePhotos} title={listing.title} />

      {!sKontakti && (
        <FuniyaKutiya
          listingId={listing.id}
          iztochnik="kutiya"
          className="mt-8 rounded-2xl border-2 border-brand-600 bg-slate-50 p-6 text-center sm:p-8"
        >
          {PLASHTANIYA_SPRENI ? (
            <>
              <p className="text-xl font-semibold text-slate-900">
                Регистрирай се безплатно и се свържи със собственика
              </p>
              <p className="mt-2 text-slate-600">
                Точният адрес, картата и телефонът на собственика.
              </p>
              <Link
                href="/register"
                className="mt-6 inline-block rounded-lg bg-slate-900 px-6 py-3 font-medium text-white hover:bg-slate-700"
              >
                Регистрация – безплатно
              </Link>
            </>
          ) : (
            <>
              <AbonamentOferta centar />
              <Link
                href={`/abonament?sled=${encodeURIComponent(`/listings/${listing.id}`)}`}
                className="mt-6 inline-block rounded-lg bg-slate-900 px-6 py-3 font-medium text-white hover:bg-slate-700"
              >
                Абонирай се – {ABONAMENT_PARVI_MESEC}
              </Link>
            </>
          )}
          <div className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm">
            {!user && (
              <Link
                href={`/login?redirectTo=${encodeURIComponent(`/listings/${listing.id}`)}`}
                className="font-medium text-slate-900 underline"
              >
                Влез
              </Link>
            )}
            <Link
              href="/dashboard/listings/new"
              className="font-medium text-slate-900 underline"
            >
              Публикувай обява безплатно
            </Link>
          </div>
        </FuniyaKutiya>
      )}

      {video && (
        <div className="mt-6">
          <a
            href={video.url}
            target="_blank"
            rel="noreferrer"
            className="text-sm font-medium text-slate-900 underline"
          >
            Гледай видео
          </a>
        </div>
      )}

      <dl className="mt-8 grid grid-cols-2 gap-4 rounded-2xl border border-slate-200 p-6 sm:grid-cols-3">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs uppercase tracking-wide text-slate-400">
              {label}
            </dt>
            <dd className="font-medium text-slate-900">{value}</dd>
          </div>
        ))}
      </dl>

      {description && (
        // Описанието не се маркира с мишка — това е трудът на собственика
        // и първото, което конкурент би копирал. Ключалка от станиол е
        // (Ctrl+U я заобикаля), но спира мързеливия. Контактите отдолу
        // НАРОЧНО остават свободни: купувачът трябва да може да копира
        // телефона, за да звънне.
        <div className="mt-8 select-none">
          <h2 className="mb-2 text-lg font-semibold">Описание</h2>
          <p className="whitespace-pre-wrap text-slate-700">
            {description}
          </p>
        </div>
      )}

      {detayli && sKontakti && detayli.lat != null && detayli.lng != null && (
        <ListingMap
          lat={detayli.lat}
          lng={detayli.lng}
          label={listing.project_name ?? detayli.address}
        />
      )}

      {prezLimit && (
        <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
          <p className="font-medium text-slate-900">
            Отвори много обяви за кратко време. Опитай отново след час.
          </p>
        </div>
      )}

      {detayli && (
        <div className="mt-8 rounded-2xl border border-slate-200 p-6">
          <h2 className="mb-3 text-lg font-semibold">Контакти</h2>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-400">
                Адрес
              </dt>
              <dd className="font-medium text-slate-900">
                {sKontakti ? (
                  detayli.address
                ) : (
                  <span className="text-slate-500">
                    {PLASHTANIYA_SPRENI ? "След регистрация" : "Само за абонати"}
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-400">
                Телефон
              </dt>
              <dd className="font-medium text-slate-900">
                {!sKontakti ? (
                  <span className="text-slate-500">
                    {PLASHTANIYA_SPRENI ? "След регистрация" : "Само за абонати"}
                  </span>
                ) : telefonZadProverka ? (
                  <TelefonSProverka
                    listingId={listing.id}
                    city={listing.cities?.name}
                  />
                ) : telefon ? (
                  <PhoneLink
                    phone={telefon}
                    listingId={listing.id}
                    city={listing.cities?.name}
                  />
                ) : (
                  "—"
                )}
              </dd>
            </div>
            {sKontakti && imeNaSobstvenika && !isOwner && (
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-400">
                  Собственик
                </dt>
                <dd className="font-medium text-slate-900">
                  {imeNaSobstvenika}
                </dd>
              </div>
            )}
          </dl>
          {!sKontakti && (
            <FuniyaKutiya
              listingId={listing.id}
              iztochnik="adres"
              className="mt-5 rounded-xl border border-accent-200 bg-accent-50 p-5 text-center"
            >
              <p className="font-medium text-slate-900">
                {PLASHTANIYA_SPRENI
                  ? "🔒 Точният адрес, телефонът и името на собственика се виждат след безплатна регистрация."
                  : "🔒 Точният адрес, телефонът и името на собственика се виждат с абонамент."}
              </p>
              {PLASHTANIYA_SPRENI ? (
                <Link
                  href="/register"
                  className="mt-4 inline-block rounded-lg bg-slate-900 px-5 py-2.5 font-medium text-white hover:bg-slate-700"
                >
                  Регистрация – безплатно
                </Link>
              ) : (
                <Link
                  href={`/abonament?sled=${encodeURIComponent(`/listings/${listing.id}`)}`}
                  className="mt-4 inline-block rounded-lg bg-slate-900 px-5 py-2.5 font-medium text-white hover:bg-slate-700"
                >
                  Абонирай се – {ABONAMENT_PARVI_MESEC}
                </Link>
              )}
              <p className="mt-3 text-xs text-slate-500">
                <Link href="/usloviya" className="underline">
                  Условия за ползване
                </Link>{" "}
                ·{" "}
                <Link href="/poveritelnost" className="underline">
                  Поверителност
                </Link>
              </p>
            </FuniyaKutiya>
          )}
        </div>
      )}

      {needsPhone && (
        <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center">
          <p className="font-medium text-slate-900">
            Добави телефона си, за да видиш всички снимки, описанието,
            мястото на картата и данните за връзка.
          </p>
          <Link
            href={`/dashboard/profile?telefon=1&next=${encodeURIComponent(`/listings/${listing.id}`)}`}
            className="mt-4 inline-block rounded-lg bg-slate-900 px-5 py-2.5 font-medium text-white hover:bg-slate-700"
          >
            Добави телефон
          </Link>
        </div>
      )}


      {sKontakti && (
        <div className="mt-8 rounded-2xl border border-slate-200 p-6 text-center">
          {isOwner ? (
            <p className="text-slate-500">Това е твоя обява.</p>
          ) : naAdmin ? (
            <p className="text-slate-500">
              За тази обява се обади на собственика на телефона по-горе.
            </p>
          ) : (
            <Link
              href={`/dashboard/messages/${listing.id}/${listing.user_id}`}
              className="inline-block rounded-lg bg-slate-900 px-5 py-2.5 font-medium text-white hover:bg-slate-700"
            >
              Пиши на {imeNaSobstvenika ?? "собственика"}
            </Link>
          )}
        </div>
      )}

      {!isOwner && (
        <Link
          href={`/proverka-na-imot?vid=${listing.type === "rent" ? "naem" : "pokupka"}${
            listing.cities?.name
              ? `&grad=${encodeURIComponent(listing.cities.name)}`
              : ""
          }`}
          className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-accent-200 bg-accent-50 p-4 hover:border-accent-400"
        >
          <span>
            <span className="block font-semibold text-slate-900">
              Провери имота, преди да платиш
            </span>
            <span className="block text-sm text-slate-600">
              Кои документи да поискаш и как да намериш юрист наблизо.
            </span>
          </span>
          <span aria-hidden="true" className="text-xl text-accent-700">
            →
          </span>
        </Link>
      )}

      {user && !isOwner && (
        <div className="mt-4 text-center">
          <ReportAgencyButton listingId={listing.id} />
        </div>
      )}
    </div>
  );
}

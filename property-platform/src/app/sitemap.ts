import type { MetadataRoute } from "next";
import { PLASHTANIYA_SPRENI } from "@/lib/abonament-cena";
import { createClient } from "@/lib/supabase/server";
import { SEO_CITIES, seoCityIds } from "@/lib/seo-cities";
import { TEMI } from "@/lib/polezno";
import { MIN_OBYAVI_ZA_INDEKS, getCeniGrad } from "@/lib/ceni-kvm";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://imotpoint.com";

// Supabase връща най-много 1000 реда на заявка, без значение от `limit`.
// Без страниците отдолу обява №1001 нататък просто изчезва от sitemap-а.
const PAGE_SIZE = 1000;

type SitemapListing = { id: string; city_id: string | null; updated_at: string };

async function activeListings() {
  const supabase = await createClient();
  const rows: SitemapListing[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("listings")
      .select("id, city_id, updated_at")
      .eq("status", "active")
      .order("id")
      .range(from, from + PAGE_SIZE - 1);
    // При грешка в базата по-добре грешка, отколкото празен sitemap:
    // празният казва на Google, че обявите ги няма, а при грешка той
    // просто пази последния добър и опитва пак.
    if (error) throw new Error(`sitemap: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return rows;
}

// Обявите за Google: само собствените, без внесените от imot.bg — те са
// копие на оригинала там и са с noindex (виж `listings/[id]/page.tsx`).
async function obyaviZaGoogle() {
  const supabase = await createClient();
  const rows: SitemapListing[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .rpc("obyavi_za_sitemap")
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(`sitemap: ${error.message}`);
    const page = (data ?? []) as SitemapListing[];
    rows.push(...page);
    if (page.length < PAGE_SIZE) break;
  }
  return rows;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [listings, cityIds, zaGoogle] = await Promise.all([
    activeListings(),
    seoCityIds(),
    obyaviZaGoogle(),
  ]);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: siteUrl, changeFrequency: "daily", priority: 1 },
    { url: `${siteUrl}/listings`, changeFrequency: "hourly", priority: 0.9 },
    { url: `${siteUrl}/about`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl}/kak-raboti`, changeFrequency: "monthly", priority: 0.5 },
    {
      url: `${siteUrl}/proverka-na-imot`,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${siteUrl}/ocenka-na-imot`,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    { url: `${siteUrl}/polezno`, changeFrequency: "weekly", priority: 0.7 },
    {
      url: `${siteUrl}/polezno/kalkulator`,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${siteUrl}/polezno/kalkulator-nasledstvo`,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    { url: `${siteUrl}/polezno/rechnik`, changeFrequency: "monthly", priority: 0.4 },
    ...TEMI.map((tema) => ({
      url: `${siteUrl}/polezno/${tema.slug}`,
      lastModified: tema.provereno,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    {
      url: `${siteUrl}/poveritelnost`,
      changeFrequency: "yearly",
      priority: 0.2,
    },
    ...(PLASHTANIYA_SPRENI
      ? []
      : [
          {
            url: `${siteUrl}/abonament`,
            changeFrequency: "monthly" as const,
            priority: 0.5,
          },
        ]),
    { url: `${siteUrl}/usloviya`, changeFrequency: "yearly", priority: 0.2 },
  ];

  // Само градовете с поне една обява — празните са noindex.
  const citiesWithListings = new Set(listings.map((listing) => listing.city_id));
  const cityRoutes: MetadataRoute.Sitemap = SEO_CITIES.filter((city) => {
    const id = cityIds.get(city.name);
    return id ? citiesWithListings.has(id) : false;
  }).map((city) => ({
    url: `${siteUrl}/imoti/${city.slug}`,
    changeFrequency: "daily",
    priority: 0.8,
  }));

  // Страниците с цени: само тези с достатъчно обяви (другите са noindex).
  const ceniRoutes: MetadataRoute.Sitemap = [];
  for (const city of SEO_CITIES) {
    const ceni = await getCeniGrad(city.name).catch(() => null);
    if (!ceni) continue;
    const dosta = (g: typeof ceni | (typeof ceni.kvartali)[number]) =>
      (g.po_vid["sale:apartment"]?.broy ?? 0) >= MIN_OBYAVI_ZA_INDEKS;
    if (!dosta(ceni)) continue;
    ceniRoutes.push({
      url: `${siteUrl}/ceni/${city.slug}`,
      changeFrequency: "weekly",
      priority: 0.8,
    });
    for (const k of ceni.kvartali.filter(dosta)) {
      ceniRoutes.push({
        url: `${siteUrl}/ceni/${city.slug}/${k.slug}`,
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }
  }

  const listingRoutes: MetadataRoute.Sitemap = zaGoogle.map((listing) => ({
    url: `${siteUrl}/listings/${listing.id}`,
    lastModified: listing.updated_at,
    changeFrequency: "daily",
    priority: 0.7,
  }));

  return [...staticRoutes, ...cityRoutes, ...ceniRoutes, ...listingRoutes];
}

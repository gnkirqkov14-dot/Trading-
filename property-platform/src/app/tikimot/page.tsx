import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { constructionLabel } from "@/lib/listing-labels";
import { TikImotLenta, type KartaImot } from "@/components/tikimot/lenta";
import type {
  ConstructionStage,
  ListingDealType,
  PropertyType,
} from "@/lib/types/database";

/**
 * „ТикИмот“ — ПРОТОТИП за преглед. Обявите като в TikTok: всеки имот на цял
 * екран, снимките се сменят настрани, следващият имот идва с плъзгане нагоре,
 * а между имотите има кратки обучителни клипове.
 *
 * Страницата не е свързана отникъде и не е в Google (noindex). Отваря се
 * само по директен адрес /tikimot.
 */

export const metadata: Metadata = {
  title: "ТикИмот (прототип)",
  robots: { index: false, follow: false },
};

const PROFIL_VNESENI = "382cdec8-d866-447d-ad1e-4b066ca7222f";

type Red = {
  id: string;
  type: ListingDealType;
  property_type: PropertyType;
  price: number | null;
  area_sqm: number | null;
  rooms: number | null;
  floor: number | null;
  year_built: number | null;
  is_furnished: boolean | null;
  construction_stage: ConstructionStage | null;
  completion_year: number | null;
  title: string;
  cities: { name: string } | null;
  neighborhoods: { name: string } | null;
  listing_photos: { url: string; position: number }[];
  listing_videos: { url: string }[];
};

export default async function TikImotPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("listings")
    .select(
      "id, type, property_type, price, area_sqm, rooms, floor, year_built, is_furnished, construction_stage, completion_year, title, cities(name), neighborhoods(name), listing_photos(url, position), listing_videos(url)",
    )
    .eq("status", "active")
    // Внесените от imot.bg обяви стоят на профила на админа (source_url не се
    // чете от гост). В прототипа показваме само обявите на собствениците.
    .neq("user_id", PROFIL_VNESENI)
    .order("created_at", { ascending: false })
    .limit(60);

  const imoti: KartaImot[] = ((data ?? []) as unknown as Red[])
    // Лентата живее от снимките: обява с по-малко от 3 снимки не става.
    .filter((r) => r.listing_photos.length >= 3)
    .slice(0, 24)
    .map((r) => ({
      id: r.id,
      sdelka: r.type,
      vid: r.property_type,
      cena: r.price,
      kvm: r.area_sqm,
      stai: r.rooms,
      etazh: r.floor,
      godina: r.year_built,
      obzaveden: r.is_furnished,
      etap: constructionLabel(r.construction_stage, r.completion_year),
      zaglavie: r.title,
      grad: r.cities?.name ?? null,
      kvartal: r.neighborhoods?.name ?? null,
      snimki: [...r.listing_photos]
        .sort((a, b) => a.position - b.position)
        .slice(0, 12)
        .map((p) => p.url),
      // Засега показваме само видеа, които браузърът пуска сам (.mp4).
      video:
        r.listing_videos.map((v) => v.url).find((u) => /\.mp4($|\?)/i.test(u)) ??
        null,
    }));

  return <TikImotLenta imoti={imoti} />;
}

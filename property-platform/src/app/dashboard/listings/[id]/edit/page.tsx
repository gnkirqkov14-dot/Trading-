import {
  KOLONI_BEZ_KONTAKTI,
  imaKontakti,
  type KontaktiNaObyava,
  type OtgovorKontakti,
} from "@/lib/listing-koloni";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAuthedUser } from "@/lib/supabase/dal";
import { createClient } from "@/lib/supabase/server";
import { EditListingForm } from "@/components/edit-listing-form";
import type {
  ListingDealType,
  PropertyType,
} from "@/lib/types/database";

type EditableListing = {
  id: string;
  user_id: string;
  type: ListingDealType;
  property_type: PropertyType;
  city_id: string | null;
  neighborhood_id: string | null;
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
  socialni_mrezhi: boolean;
  title: string;
  description: string | null;
  address: string;
  phone: string;
  listing_photos: { url: string; position: number }[];
  listing_videos: { url: string }[];
};

export const metadata: Metadata = { title: "Редакция на обява" };

export default async function EditListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getAuthedUser();
  const supabase = await createClient();

  const [{ data: listingData }, { data: neighborhoods }] = await Promise.all([
    supabase
      .from("listings")
      .select(`${KOLONI_BEZ_KONTAKTI}, socialni_mrezhi, listing_photos(url, position), listing_videos(url)`)
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.from("neighborhoods").select("id, city_id, name").order("name"),
  ]);

  const baza = listingData as unknown as Omit<
    EditableListing,
    keyof KontaktiNaObyava
  > | null;

  if (!baza) {
    notFound();
  }

  const { data: kontakti } = await supabase.rpc("obyava_kontakti", {
    p_id: baza.id,
  });

  if (!imaKontakti(kontakti as OtgovorKontakti)) {
    notFound();
  }

  const listing = {
    ...baza,
    ...(kontakti as KontaktiNaObyava),
  } as EditableListing;

  // Само текущо избраното населено място — останалите се търсят динамично
  // в SettlementSearch (в базата вече са всичките 5267).
  const { data: settlement } = listing.city_id
    ? await supabase
        .from("cities")
        .select("id, name, region, municipality, is_village")
        .eq("id", listing.city_id)
        .maybeSingle()
    : { data: null };

  const photoUrls = [...listing.listing_photos]
    .sort((a, b) => a.position - b.position)
    .map((p) => p.url);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="mb-6 text-2xl font-semibold">Редакция на обява</h1>
      <EditListingForm
        listingId={listing.id}
        userId={user.id}
        neighborhoods={neighborhoods ?? []}
        initial={{
          type: listing.type,
          propertyType: listing.property_type,
          settlement,
          neighborhoodId: listing.neighborhood_id,
          price: listing.price,
          areaSqm: listing.area_sqm,
          rooms: listing.rooms,
          floor: listing.floor,
          yearBuilt: listing.year_built,
          heating: listing.heating,
          hasParking: listing.has_parking ?? false,
          hasElevator: listing.has_elevator ?? false,
          hasTerrace: listing.has_terrace ?? false,
          isFurnished: listing.is_furnished ?? false,
          socialniMrezhi: listing.socialni_mrezhi,
          title: listing.title,
          description: listing.description,
          address: listing.address,
          phone: listing.phone,
          videoUrl: listing.listing_videos[0]?.url ?? null,
          photoUrls,
        }}
      />
    </div>
  );
}

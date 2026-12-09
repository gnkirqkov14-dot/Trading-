import Link from "next/link";
import Image from "next/image";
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

export type ListingCardData = {
  id: string;
  type: ListingDealType;
  property_type: PropertyType;
  price: number | null;
  area_sqm: number;
  rooms: number | null;
  status: ListingStatus;
  construction_stage: ConstructionStage | null;
  completion_year: number | null;
  title: string;
  cities: { name: string } | null;
  neighborhoods: { name: string } | null;
  listing_photos: { url: string; position: number }[];
};

export function ListingCard({ listing }: { listing: ListingCardData }) {
  const coverPhoto = [...listing.listing_photos].sort(
    (a, b) => a.position - b.position,
  )[0];

  const stageLabel = constructionLabel(
    listing.construction_stage,
    listing.completion_year,
  );

  const location = [listing.neighborhoods?.name, listing.cities?.name]
    .filter(Boolean)
    .join(", ");

  const naKvm = cenaNaKvm(listing.price, listing.area_sqm, listing.type);

  return (
    <Link
      href={`/listings/${listing.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:shadow-md"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        {coverPhoto ? (
          // През `next/image`, за да не тегли картичка от 300px цял кадър
          // от телефон. `sizes` казва колко широка е тя на всеки екран.
          <Image
            src={coverPhoto.url}
            alt={listing.title}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            draggable={false}
            className="select-none object-cover transition group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-slate-400">
            Няма снимка
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-lg font-bold text-slate-900">
            {formatPrice(listing.price)}
            {listing.price !== null && listing.type === "rent" && (
              <span className="text-sm font-normal text-slate-500">
                /мес.
              </span>
            )}
            {naKvm && (
              <span className="ml-1.5 text-sm font-normal text-slate-500">
                ({naKvm})
              </span>
            )}
          </span>
          <span className="flex shrink-0 gap-1">
            {listing.status !== "active" && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                {STATUS_LABELS[listing.status]}
              </span>
            )}
            {stageLabel && (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
                {stageLabel}
              </span>
            )}
          </span>
        </div>

        <p className="truncate font-medium text-slate-900">{listing.title}</p>

        <p className="text-sm text-slate-500">
          {PROPERTY_TYPE_LABELS[listing.property_type]} ·{" "}
          {DEAL_TYPE_LABELS[listing.type]}
        </p>

        <p className="text-sm text-slate-500">
          {listing.area_sqm} м²
          {listing.rooms ? ` · ${listing.rooms} стаи` : ""}
          {location ? ` · ${location}` : ""}
        </p>
      </div>
    </Link>
  );
}

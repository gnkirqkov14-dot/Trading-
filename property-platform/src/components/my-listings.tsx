"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  confirmListingActive,
  deleteListing,
  setListingStatus,
} from "@/lib/actions/listings";
import {
  DEAL_TYPE_LABELS,
  PROPERTY_TYPE_LABELS,
  STATUS_LABELS,
  formatPrice,
} from "@/lib/listing-labels";
import { OtzivProzorec } from "@/components/otzivi/otziv-forma";
import type {
  ListingDealType,
  ListingStatus,
  PropertyType,
} from "@/lib/types/database";

export type MyListing = {
  id: string;
  title: string;
  type: ListingDealType;
  property_type: PropertyType;
  price: number | null;
  status: ListingStatus;
  reminder_count: number;
  last_confirmed_at: string;
};

// Ден 23: напомняне по имейл, ден 30: обявата става "Неактуална" и се
// скрива, ден 44: архив. Същите числа са в process_listing_reminders()
// (20261209170000_arhiv_sled_44_dni.sql).
const REMINDER_SCHEDULE_DAYS = [23, 30, 44] as const;

function dni(n: number) {
  return `${n} ${n === 1 ? "ден" : "дни"}`;
}

function daysSince(dateString: string) {
  const ms = Date.now() - new Date(dateString).getTime();
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

type Svalena = { id: string; title: string; type: ListingDealType };

// Питаме веднъж на обява (на това устройство), за да не досаждаме, ако
// човекът я активира и свали пак.
const PITAN_KLYUCH = "ip_otziv_svalena_";

function pitanZa(id: string) {
  try {
    return localStorage.getItem(PITAN_KLYUCH + id) === "1";
  } catch {
    return false;
  }
}

export function MyListings({ listings }: { listings: MyListing[] }) {
  // При сваляне/изтриване на обява: „Беше ли ти полезна платформата?“.
  // Държи се тук, не в реда — изтритата обява изчезва от списъка заедно
  // с реда си, а въпросът трябва да остане.
  const [svalena, setSvalena] = useState<Svalena | null>(null);

  function naSvalyane(l: Svalena) {
    if (pitanZa(l.id)) return;
    try {
      localStorage.setItem(PITAN_KLYUCH + l.id, "1");
    } catch {}
    setSvalena(l);
  }

  const prozorec = svalena && (
    <OtzivProzorec
      otvoren
      zatvori={() => setSvalena(null)}
      svalyane={{
        listingId: svalena.id,
        cel: svalena.type === "rent" ? "naem" : "prodazhba",
        zaglavie: svalena.title,
      }}
    />
  );

  if (listings.length === 0) {
    return (
      <>
        <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
          Нямаш публикувани обяви още.
        </p>
        {prozorec}
      </>
    );
  }

  return (
    <>
      <ul className="flex flex-col divide-y divide-slate-200 rounded-2xl border border-slate-200">
        {listings.map((listing) => (
          <MyListingRow key={listing.id} listing={listing} naSvalyane={naSvalyane} />
        ))}
      </ul>
      {prozorec}
    </>
  );
}

function MyListingRow({
  listing,
  naSvalyane,
}: {
  listing: MyListing;
  naSvalyane: (l: Svalena) => void;
}) {
  const svalena = { id: listing.id, title: listing.title, type: listing.type };
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState(listing.status);
  const [reminderCount, setReminderCount] = useState(listing.reminder_count);
  const [lastConfirmedAt, setLastConfirmedAt] = useState(
    listing.last_confirmed_at,
  );
  const [error, setError] = useState<string | null>(null);

  const daysSinceConfirm = daysSince(lastConfirmedAt);
  const stage = Math.min(reminderCount, REMINDER_SCHEDULE_DAYS.length - 1);
  const daysUntilNext = REMINDER_SCHEDULE_DAYS[stage] - daysSinceConfirm;

  function toggleStatus() {
    const next = status === "active" ? "inactive" : "active";
    setError(null);
    startTransition(async () => {
      try {
        await setListingStatus(listing.id, next);
        setStatus(next);
        setReminderCount(0);
        setLastConfirmedAt(new Date().toISOString());
        if (next === "inactive") naSvalyane(svalena);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Грешка.");
      }
    });
  }

  function handleSvali() {
    setError(null);
    startTransition(async () => {
      try {
        await setListingStatus(listing.id, "inactive");
        setStatus("inactive");
        setReminderCount(0);
        setLastConfirmedAt(new Date().toISOString());
        naSvalyane(svalena);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Грешка.");
      }
    });
  }

  // Трябва ли човекът да избере: чака потвърждение или вече е скрита.
  const chakaIzbor =
    status === "expired" ||
    status === "archived" ||
    (status === "active" && reminderCount >= 1);
  const gotovo = listing.type === "rent" ? "Отдадена е" : "Продадена е";

  function handleConfirm() {
    setError(null);
    startTransition(async () => {
      try {
        await confirmListingActive(listing.id);
        setStatus("active");
        setReminderCount(0);
        setLastConfirmedAt(new Date().toISOString());
      } catch (err) {
        setError(err instanceof Error ? err.message : "Грешка.");
      }
    });
  }

  function handleDelete() {
    if (!confirm(`Да изтрия ли обявата "${listing.title}"?`)) return;
    setError(null);
    startTransition(async () => {
      try {
        await deleteListing(listing.id);
        naSvalyane(svalena);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Грешка.");
      }
    });
  }

  return (
    <li className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <Link
          href={`/listings/${listing.id}`}
          className="font-medium text-slate-900 hover:underline"
        >
          {listing.title}
        </Link>
        <p className="text-sm text-slate-500">
          {PROPERTY_TYPE_LABELS[listing.property_type]} ·{" "}
          {DEAL_TYPE_LABELS[listing.type]} ·{" "}
          {formatPrice(listing.price)} ·{" "}
          <span
            className={
              status === "active"
                ? "text-accent-600"
                : status === "archived"
                  ? "text-red-600"
                  : "text-amber-600"
            }
          >
            {STATUS_LABELS[status]}
          </span>
        </p>

        {chakaIzbor ? (
          <div className="mt-3 rounded-xl border-2 border-red-500 bg-red-50 p-4">
            <p className="text-lg font-extrabold uppercase leading-snug text-red-600 sm:text-xl">
              {status === "active"
                ? daysUntilNext > 0
                  ? `Внимание: обявата ще се скрие след ${dni(daysUntilNext)}!`
                  : "Внимание: обявата ще се скрие всеки момент!"
                : status === "expired"
                  ? "Обявата е скрита и никой не я вижда!"
                  : "Обявата е в архив и никой не я вижда!"}
            </p>
            <p className="mt-1 text-sm font-semibold text-red-700">
              Избери едно от двете
              {status === "expired" && daysUntilNext > 0
                ? ` — след ${dni(daysUntilNext)} отива в архив.`
                : "."}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleConfirm}
                disabled={isPending}
                className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                Още е актуална — остави я
              </button>
              <button
                type="button"
                onClick={handleSvali}
                disabled={isPending}
                className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {gotovo} — свали я
              </button>
            </div>
          </div>
        ) : (
          status === "active" &&
          daysUntilNext > 0 && (
            <p className="text-xs text-slate-400">
              Потвърди до {dni(daysUntilNext)}, за да не получиш напомняне.
            </p>
          )
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>

      <div className="flex flex-wrap gap-2">
        <Link
          href={`/dashboard/listings/${listing.id}/edit`}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Редактирай
        </Link>
        {status === "active" && !chakaIzbor && (
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isPending}
            className="rounded-lg border border-accent-300 px-3 py-1.5 text-sm font-medium text-accent-700 hover:bg-accent-50 disabled:opacity-50"
          >
            Обявата е още активна
          </button>
        )}
        <button
          type="button"
          onClick={toggleStatus}
          disabled={isPending}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {status === "active" ? "Деактивирай" : "Активирай"}
        </button>
        <button
          type="button"
          onClick={handleDelete}
          disabled={isPending}
          className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
        >
          Изтрий
        </button>
      </div>
    </li>
  );
}

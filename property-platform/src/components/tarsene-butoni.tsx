"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { tarseneDeystvie } from "@/lib/actions/tarseniya";

export function TarseneButoni({
  id,
  aktivno,
  admin = false,
  moe,
}: {
  id: string;
  aktivno: boolean;
  admin?: boolean;
  moe: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function napravi(d: "zatvori" | "podnovi" | "iztriy" | "skriy") {
    setError(null);
    setPending(true);
    try {
      await tarseneDeystvie(id, d);
      if (d === "iztriy") router.push("/tarsya-imot/moi");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Грешка.");
    } finally {
      setPending(false);
    }
  }

  const btn =
    "rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {moe && (
          <>
            <Link href={`/tarsya-imot/${id}/promeni`} className={btn}>
              Промени
            </Link>
            {aktivno ? (
              <button disabled={pending} onClick={() => napravi("zatvori")} className={btn}>
                Намерих, затвори
              </button>
            ) : (
              <button disabled={pending} onClick={() => napravi("podnovi")} className={btn}>
                Пусни пак (60 дни)
              </button>
            )}
            {aktivno && (
              <button disabled={pending} onClick={() => napravi("podnovi")} className={btn}>
                Поднови с 60 дни
              </button>
            )}
            <button
              disabled={pending}
              onClick={() => napravi("iztriy")}
              className="rounded-full px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
            >
              Изтрий
            </button>
          </>
        )}
        {admin && !moe && aktivno && (
          <button
            disabled={pending}
            onClick={() => napravi("skriy")}
            className="rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            Админ: скрий търсенето
          </button>
        )}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

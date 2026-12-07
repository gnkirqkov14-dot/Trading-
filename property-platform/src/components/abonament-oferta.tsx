import {
  ABONAMENT_CENA,
  ABONAMENT_PARVI_MESEC,
  ABONAMENT_PREDIMSTVA,
} from "@/lib/abonament-cena";

/**
 * Цената и предимствата на абонамента. Задължителният ред с редовната цена
 * стои под бутона (`ABONAMENT_SLED_TOVA`), не тук.
 */
export function AbonamentOferta({
  golyama = false,
  centar = false,
}: {
  golyama?: boolean;
  centar?: boolean;
}) {
  return (
    <div>
      <p
        className={`font-semibold text-slate-900 ${golyama ? "text-2xl" : "text-xl"}`}
      >
        Вместо 4 500 € комисиона — {ABONAMENT_PARVI_MESEC}
      </p>
      <p className="mt-1 text-sm text-slate-500">
        3% комисиона на агенция при имот за 150 000 € са 4 500 €. Тук
        говориш директно със собственика.
      </p>
      <p
        className={`mt-4 font-bold text-slate-900 ${golyama ? "text-5xl" : "text-4xl"}`}
      >
        <span
          className={`mr-3 font-semibold text-slate-400 line-through ${golyama ? "text-3xl" : "text-2xl"}`}
        >
          {ABONAMENT_CENA}
        </span>
        {ABONAMENT_PARVI_MESEC}
      </p>
      <ul className={`mt-5 flex max-w-md flex-col gap-2 text-left text-slate-700 ${centar ? "mx-auto" : ""}`}>
        {ABONAMENT_PREDIMSTVA.map((p) => (
          <li key={p} className="flex gap-2">
            <span className="font-bold text-accent-600">✓</span>
            <span>{p}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

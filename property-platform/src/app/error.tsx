"use client";

import { GreshkaZarezhdane } from "@/components/greshka-zarezhdane";

// Последна защита: ако страница хвърли грешка (напр. базата не отговори),
// човек вижда съобщение и бутон, а не празна или счупена страница.
export default function Greshka({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <GreshkaZarezhdane
        zaglavie="Страницата не се зареди"
        tekst="Временен проблем с връзката. Опитай отново след секунда."
        onReset={reset}
      />
    </div>
  );
}

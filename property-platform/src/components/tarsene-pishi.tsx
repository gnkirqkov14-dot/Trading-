"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { pishiPoTarsene } from "@/lib/actions/tarseniya";

export function TarsenePishi({
  tarseneId,
  doUserId,
  placeholder = "Напиши съобщение…",
  sledTova,
}: {
  tarseneId: string;
  doUserId: string | null;
  placeholder?: string;
  /** Къде да отиде след първото съобщение (разговорът). */
  sledTova?: string;
}) {
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      await pishiPoTarsene({ tarseneId, doUserId, content });
      setContent("");
      if (sledTova) router.push(sledTova);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Грешка.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        rows={4}
        maxLength={2000}
        placeholder={placeholder}
        className="rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-slate-900"
        required
      />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="self-end rounded-full bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-700 disabled:opacity-60"
      >
        {pending ? "Изпращане…" : "Изпрати"}
      </button>
    </form>
  );
}

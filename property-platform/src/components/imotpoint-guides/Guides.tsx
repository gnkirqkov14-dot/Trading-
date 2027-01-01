"use client";

import Image from "next/image";
import { useId, useRef, useState } from "react";
import items from "./guides.json";
import "./Guides.css";

const url = (key: string, ext: "webp" | "mp4") => "/imotpoint-guides/" + key + "." + ext;

export default function Guides() {
  const title = useId();
  const dialogTitle = useId();
  const modal = useRef<HTMLDialogElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const [index, setIndex] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const item = index === null ? null : items[index];

  function open(i: number) {
    if (i < 0 || i >= items.length || !modal.current) return;
    if (!modal.current.open) modal.current.showModal();
    setFailed(false);
    setIndex(i);
    modal.current.scrollTop = 0;
  }
  return (
    <section id="kak-se-polzva-saytat" className="ip-guide" lang="bg" aria-labelledby={title}>
      <p className="ip-eyebrow">ImotPoint · {items.length} кратки видеа</p>
      <h2 className="font-display" id={title}>Как се ползва сайтът</h2>
      <ol className="ip-grid">
        {items.map((entry, i) => (
          <li key={entry.key}>
            <a className="ip-tile" href={url(entry.key, "mp4")} aria-haspopup="dialog"
              onClick={(event) => {
                if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey ||
                    typeof modal.current?.showModal !== "function") return;
                event.preventDefault();
                open(i);
              }}>
              <span className="ip-cover" aria-hidden="true">
                <Image unoptimized src={url(entry.key, "webp")} alt="" width={87} height={155}
                  loading="lazy" decoding="async" />
              </span>
              <span className="ip-labels">
                <small>{String(i + 1).padStart(2, "0")} · {entry.duration} мин.</small>
                <strong>{entry.title}</strong>
                <span>{entry.description}</span>
              </span>
            </a>
          </li>
        ))}
      </ol>
      <dialog ref={modal} aria-labelledby={dialogTitle}
        onClose={() => {
          player.current?.pause();
          setIndex(null);
        }}
        onClick={(e) => {if (e.target === e.currentTarget) e.currentTarget.close();}}>
        <button type="button" className="ip-close" onClick={() => modal.current?.close()} aria-label="Затвори видеото">×</button>
        {item && index !== null && (
          <div className="ip-main">
            <video key={item.key} ref={player} src={url(item.key, "mp4")} poster={url(item.key, "webp")}
              controls autoPlay playsInline preload="metadata" aria-label={item.title}
              onError={() => setFailed(true)} />
            <div className="ip-info">
              <h3 id={dialogTitle} aria-live="polite">{item.title}</h3>
              <p>{item.description}</p>
              {failed && <div role="alert" className="ip-error">Видеото не се зареди. <a href={url(item.key,"mp4")}>Отвори файла</a> или виж текста по-долу.</div>}
              <a href={item.href} className="ip-action">{item.link} →</a>
              <div className="ip-pages">
                <button type="button" disabled={index === 0} onClick={() => open(index - 1)}>← Назад</button>
                <button type="button" disabled={index === items.length - 1} onClick={() => open(index + 1)}>Следващо →</button>
              </div>
              <details key={item.key}>
                <summary>Текст на видеото</summary>
                <div tabIndex={0}>{item.transcript}</div>
              </details>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}

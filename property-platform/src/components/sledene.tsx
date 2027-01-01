"use client";

import { useEffect, useRef } from "react";
import { zapishiSabitie, type Funkciya } from "@/lib/sabitie";

/** Записва едно действие при показване (напр. „сметна оценка“). */
export function SabitiePriPokazvane({
  funkciya,
  deystvie,
  detayl,
}: {
  funkciya: Funkciya;
  deystvie: string;
  detayl?: string;
}) {
  useEffect(() => {
    zapishiSabitie(funkciya, deystvie, detayl);
  }, [funkciya, deystvie, detayl]);
  return null;
}

/**
 * Обвивка около калкулатор/списък: при първото натискане или писане вътре
 * записва „polzva“ — тоест човекът не само е отворил страницата, а е
 * започнал да го ползва. Веднъж на показване.
 */
export function SledeneZaPolzvane({
  funkciya,
  children,
}: {
  funkciya: Funkciya;
  children: React.ReactNode;
}) {
  const zapisano = useRef(false);
  const zapishi = () => {
    if (zapisano.current) return;
    zapisano.current = true;
    zapishiSabitie(funkciya, "polzva");
  };
  return (
    <div onClickCapture={zapishi} onInputCapture={zapishi}>
      {children}
    </div>
  );
}

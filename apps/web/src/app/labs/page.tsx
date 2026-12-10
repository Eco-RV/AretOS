"use client";

import dynamic from "next/dynamic";

// Todo en esta vista sale del navegador (GitHub, entrenos, wallet): se renderiza solo en el cliente.
const WeekView = dynamic(() => import("@/components/week-view").then((m) => m.WeekView), { ssr: false });

export default function MiSemana() {
  return <WeekView />;
}

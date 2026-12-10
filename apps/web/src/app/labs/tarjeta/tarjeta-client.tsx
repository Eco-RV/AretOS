"use client";

import dynamic from "next/dynamic";

export const TarjetaClient = dynamic(() => import("@/components/tarjeta-view").then((m) => m.TarjetaView), { ssr: false });

"use client";

import dynamic from "next/dynamic";

export const RetosClient = dynamic(() => import("@/components/retos-view").then((m) => m.RetosView), { ssr: false });

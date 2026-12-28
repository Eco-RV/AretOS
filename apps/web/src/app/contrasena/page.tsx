"use client";

import dynamic from "next/dynamic";

const PasswordView = dynamic(() => import("@/modules/auth/presentation/password-view").then((m) => m.PasswordView), { ssr: false });

export default function Contrasena() {
  return <PasswordView />;
}

"use client";

import dynamic from "next/dynamic";

const SignInView = dynamic(() => import("@/modules/auth/presentation/sign-in-view").then((m) => m.SignInView), { ssr: false });

export default function Entrar() {
  return <SignInView />;
}

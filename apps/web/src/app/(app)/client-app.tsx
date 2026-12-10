"use client";

import dynamic from "next/dynamic";

const Gate = dynamic(
  async () => {
    const [{ SessionGate }, { AppShell }] = await Promise.all([
      import("@/modules/auth/presentation/session"),
      import("@/shared/presentation/app-shell"),
    ]);
    function Gated({ children }: { children: React.ReactNode }) {
      return (
        <SessionGate>
          <AppShell>{children}</AppShell>
        </SessionGate>
      );
    }
    return Gated;
  },
  { ssr: false },
);

export function ClientApp({ children }: { children: React.ReactNode }) {
  return <Gate>{children}</Gate>;
}

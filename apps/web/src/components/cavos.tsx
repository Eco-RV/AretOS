"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { CavosProvider, useCavos } from "@cavos/kit/react";
import { config } from "@/lib/config";

// Cuenta Stellar sin extensión: el usuario entra con Google o email y Cavos
// le crea una cuenta en testnet. Sirve para cobrar premios, porque el contrato
// solo pide la firma del verificador.

type CavosAccount = {
  enabled: boolean;
  address: string | null;
  email: string | null;
  preparing: boolean;
  error: string | null;
  open: () => void;
  logout: () => void;
};

const disabled: CavosAccount = {
  enabled: false,
  address: null,
  email: null,
  preparing: false,
  error: null,
  open: () => {},
  logout: () => {},
};

const Ctx = createContext<CavosAccount>(disabled);

export const useCavosAccount = () => useContext(Ctx);

function Bridge({ children }: { children: ReactNode }) {
  const cavos = useCavos();
  const [preparing, setPreparing] = useState(false);
  const [ready, setReady] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const stellar = cavos.wallet?.chain === "stellar" ? cavos.wallet : null;

  useEffect(() => {
    if (!stellar) return;
    let alive = true;
    (async () => {
      try {
        if (stellar.status === "undeployed") {
          setPreparing(true);
          await stellar.create();
        }
        if (alive) setReady(stellar.address);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : "No se pudo crear la cuenta.");
      } finally {
        if (alive) setPreparing(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [stellar]);

  const value: CavosAccount = {
    enabled: true,
    address: stellar && ready === stellar.address ? ready : null,
    email: cavos.user?.email ?? null,
    preparing: preparing || cavos.isLoading,
    error: error ?? cavos.authError,
    open: cavos.openModal,
    logout: () => {
      setReady(null);
      cavos.logout();
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function CavosGate({ children }: { children: ReactNode }) {
  if (!config.cavosAppId) return <>{children}</>;
  return (
    <CavosProvider
      config={{
        appId: config.cavosAppId,
        chains: ["stellar"],
        defaultChain: "stellar",
        network: "testnet",
        // No cambiar nunca: define las direcciones de las cuentas ya creadas.
        appSalt: "aret-os",
        // Debe estar registrada tal cual en Callback URLs del dashboard de Cavos.
        redirectUri: `${window.location.origin}/retos`,
      }}
      modal={{ appName: "Aret", theme: "dark", primaryColor: "#2dd4bf", backgroundColor: "#000000", providers: ["google", "email"] }}
    >
      <Bridge>{children}</Bridge>
    </CavosProvider>
  );
}

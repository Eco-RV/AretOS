"use client";

import { useCallback, useEffect, useState } from "react";
import { contract } from "@stellar/stellar-sdk";
import { config } from "./config";
import { createLocalStore } from "./local-store";

export type OnchainChallenge = {
  id: number;
  sponsor: string;
  token: string;
  title: string;
  prize: bigint; // 7 decimales
  max_winners: number;
  winners: number;
  deadline: bigint; // segundos Unix
  refunded: boolean;
};

const STROOPS = BigInt(10_000_000);

export function formatAmount(v: bigint) {
  const whole = v / STROOPS;
  const frac = Number(v % STROOPS) / Number(STROOPS);
  return frac ? (Number(whole) + frac).toLocaleString("es-CR", { maximumFractionDigits: 2 }) : whole.toLocaleString("es-CR");
}

export function tokenSymbol(token: string) {
  return token === config.xlmSac ? "XLM" : "USDC";
}

export function shortAddress(a: string) {
  return `${a.slice(0, 4)}…${a.slice(-4)}`;
}

/* ---------- Wallet (Stellar Wallets Kit, solo en el navegador) ---------- */

const walletStore = createLocalStore<string | null>("aret:wallet", null);
export const useWalletAddress = walletStore.use;

let kitReady: Promise<typeof import("@creit.tech/stellar-wallets-kit/sdk").StellarWalletsKit> | null = null;

function kit() {
  kitReady ??= (async () => {
    const [{ StellarWalletsKit }, { defaultModules }, { Networks, SwkAppDarkTheme }] = await Promise.all([
      import("@creit.tech/stellar-wallets-kit/sdk"),
      import("@creit.tech/stellar-wallets-kit/modules/utils"),
      import("@creit.tech/stellar-wallets-kit/types"),
    ]);
    StellarWalletsKit.init({
      modules: defaultModules(),
      network: Networks.TESTNET,
      theme: { ...SwkAppDarkTheme, background: "#000000", "background-secondary": "#16181c", border: "#2f3336", primary: "#2dd4bf", "primary-foreground": "#000000" },
    });
    return StellarWalletsKit;
  })();
  return kitReady;
}

export async function connectWallet() {
  const k = await kit();
  const { address } = await k.authModal();
  walletStore.set(address);
  return address;
}

export async function disconnectWallet() {
  walletStore.set(null);
  try {
    (await kit()).disconnect();
  } catch {
    /* sin sesión activa */
  }
}

/* ---------- Contrato de escrow ---------- */

type EscrowClient = contract.Client & {
  challenge_count: () => Promise<contract.AssembledTransaction<number>>;
  get_challenge: (a: { challenge_id: number }) => Promise<contract.AssembledTransaction<OnchainChallenge>>;
  is_winner: (a: { challenge_id: number; user: string }) => Promise<contract.AssembledTransaction<boolean>>;
  create_challenge: (a: {
    sponsor: string;
    token: string;
    title: string;
    prize: bigint;
    max_winners: number;
    deadline: bigint;
  }) => Promise<contract.AssembledTransaction<number>>;
};

let readClient: Promise<EscrowClient> | null = null;

function escrow(publicKey?: string) {
  const base = { contractId: config.contractId, rpcUrl: config.rpcUrl, networkPassphrase: config.networkPassphrase };
  if (!publicKey) {
    readClient ??= contract.Client.from(base) as Promise<EscrowClient>;
    return readClient;
  }
  return contract.Client.from({
    ...base,
    publicKey,
    signTransaction: async (xdr, opts) => (await kit()).signTransaction(xdr, { ...opts, address: publicKey }),
  }) as Promise<EscrowClient>;
}

export async function listChallenges(): Promise<OnchainChallenge[]> {
  const c = await escrow();
  const count = (await c.challenge_count()).result;
  const ids = Array.from({ length: count }, (_, i) => count - 1 - i);
  return Promise.all(ids.map(async (id) => ({ ...(await c.get_challenge({ challenge_id: id })).result, id })));
}

export async function isWinner(challengeId: number, user: string) {
  const c = await escrow();
  return (await c.is_winner({ challenge_id: challengeId, user })).result;
}

export async function createChallenge(input: {
  sponsor: string;
  title: string;
  prize: number; // en XLM
  maxWinners: number;
  days: number;
}) {
  const c = await escrow(input.sponsor);
  const tx = await c.create_challenge({
    sponsor: input.sponsor,
    token: config.xlmSac,
    title: input.title,
    prize: BigInt(Math.round(input.prize * 1e7)),
    max_winners: input.maxWinners,
    deadline: BigInt(Math.floor(Date.now() / 1000) + input.days * 86_400),
  });
  const sent = await tx.signAndSend();
  const hash = sent.sendTransactionResponse?.hash ?? sent.getTransactionResponse?.txHash;
  return { id: sent.result, hash };
}

export function useChallenges() {
  const [state, setState] = useState<{ loading: boolean; items: OnchainChallenge[]; error?: string }>({ loading: true, items: [] });
  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true }));
    listChallenges()
      .then((items) => setState({ loading: false, items }))
      .catch((e: Error) => setState((s) => ({ ...s, loading: false, error: e.message })));
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde la red
  useEffect(reload, [reload]);
  return { ...state, reload };
}

/* ---------- Cobro: el verificador (API en Rust) confirma el hito y paga ---------- */

export type ClaimResult = {
  verified: { github: string; streak: number };
  payout: { challenge_id: number; user: string; payout: string; tx_hash?: string; explorer?: string };
};

export async function claimPrize(challengeId: number, user: string, github: string): Promise<ClaimResult> {
  const res = await fetch(`${config.apiUrl}/claim`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ challenge_id: challengeId, user, github }),
  }).catch(() => {
    throw new Error("No se pudo conectar con el verificador de Aret. Probá de nuevo en unos segundos.");
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? "No se pudo cobrar el premio.");
  return body as ClaimResult;
}

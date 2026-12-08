// Crea un reto en testnet con la llave del sponsor de prueba (.env), por la misma ruta del SDK que usa la web.
// Uso (desde la raíz): node scripts/crear-reto.cjs . "Título" 50 5 7   (premio XLM, ganadores, días)
const fs = require("fs");
const path = require("path");
const root = process.argv[2];
const sdk = require(require.resolve("@stellar/stellar-sdk", { paths: [path.join(root, "apps/web")] }));
const { contract, Keypair } = sdk;

const env = Object.fromEntries(
  fs.readFileSync(path.join(root, ".env"), "utf8").split(/\r?\n/).filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]),
);

(async () => {
  const [title, prize, winners, days] = process.argv.slice(3);
  const kp = Keypair.fromSecret(env.SPONSOR_SECRET);
  const passphrase = env.STELLAR_NETWORK_PASSPHRASE;
  const client = await contract.Client.from({
    contractId: env.CHALLENGE_ESCROW_ID,
    rpcUrl: env.STELLAR_RPC_URL,
    networkPassphrase: passphrase,
    publicKey: kp.publicKey(),
    signTransaction: contract.basicNodeSigner(kp, passphrase).signTransaction,
  });
  const tx = await client.create_challenge({
    sponsor: kp.publicKey(),
    token: env.XLM_SAC_ID,
    title,
    prize: BigInt(Math.round(Number(prize) * 1e7)),
    max_winners: Number(winners),
    deadline: BigInt(Math.floor(Date.now() / 1000) + Number(days) * 86400),
  });
  const sent = await tx.signAndSend();
  console.log(JSON.stringify({ id: sent.result, hash: sent.sendTransactionResponse?.hash }));
})().catch((e) => {
  console.error("ERROR", e?.message ?? e);
  process.exit(1);
});

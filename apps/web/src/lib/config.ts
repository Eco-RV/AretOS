export const config = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080",
  contractId: process.env.NEXT_PUBLIC_CONTRACT_ID ?? "CBSYGBBYIKNUNUVZZXWMTKJHF42ASSLRP6IEZ3IU43JZQZA24QPVQLEH",
  rpcUrl: process.env.NEXT_PUBLIC_STELLAR_RPC_URL ?? "https://soroban-testnet.stellar.org",
  networkPassphrase: process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE ?? "Test SDF Network ; September 2015",
  xlmSac: process.env.NEXT_PUBLIC_XLM_SAC ?? "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
  explorer: "https://stellar.expert/explorer/testnet",
  cavosAppId: process.env.NEXT_PUBLIC_CAVOS_APP_ID ?? "",
};

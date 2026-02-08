import { createConfig, http } from "wagmi";
import { sepolia, localhost } from "wagmi/chains";
import { getDefaultConfig } from "connectkit";

export const config = createConfig(
  getDefaultConfig({
    appName: "Onchain Escrow",
    walletConnectProjectId: "YOUR_WC_PROJECT_ID",
    chains: [sepolia, localhost],
    transports: {
      [sepolia.id]: http(),
      [localhost.id]: http(),
    },
  })
);
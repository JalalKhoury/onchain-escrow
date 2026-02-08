export const ESCROW_FACTORY_ADDRESS =
  "0xYOUR_FACTORY_ADDRESS";

export const EscrowFactoryABI = [
  {
    type: "function",
    name: "createEscrow",
    stateMutability: "payable",
    inputs: [
      { name: "freelancer", type: "address" },
      { name: "arbiter", type: "address" },
      { name: "token", type: "address" },
      { name: "milestones", type: "uint256[]" },
      { name: "disputeWindow", type: "uint256" },
    ],
    outputs: [{ type: "address" }],
  },
];
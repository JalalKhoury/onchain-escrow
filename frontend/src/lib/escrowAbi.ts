export const EscrowABI = [
  {
    type: "function",
    name: "milestoneCount",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "milestones",
    stateMutability: "view",
    inputs: [{ name: "", type: "uint256" }],
    outputs: [
      { name: "amount", type: "uint256" },
      { name: "released", type: "bool" },
      { name: "disputed", type: "bool" },
      { name: "disputeDeadline", type: "uint64" },
    ],
  },
  {
    type: "function",
    name: "requestRelease",
    stateMutability: "nonpayable",
    inputs: [{ name: "milestoneId", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "approveMilestone",
    stateMutability: "nonpayable",
    inputs: [{ name: "milestoneId", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "approveMilestoneWithSig",
    stateMutability: "nonpayable",
    inputs: [
      { name: "milestoneId", type: "uint256" },
      { name: "deadline", type: "uint256" },
      { name: "v", type: "uint8" },
      { name: "r", type: "bytes32" },
      { name: "s", type: "bytes32" },
    ],
    outputs: [],
  },
] as const;
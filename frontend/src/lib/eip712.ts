import { Address } from "viem";

export function buildApproveTypedData(
  chainId: number,
  escrow: Address,
  milestoneId: number,
  nonce: bigint,
  deadline: bigint
) {
  return {
    domain: {
      name: "Escrow",
      version: "1",
      chainId,
      verifyingContract: escrow,
    },
    types: {
      ApproveMilestone: [
        { name: "escrow", type: "address" },
        { name: "milestoneId", type: "uint256" },
        { name: "nonce", type: "uint256" },
        { name: "deadline", type: "uint256" },
      ],
    },
    primaryType: "ApproveMilestone" as const,
    message: {
      escrow,
      milestoneId,
      nonce,
      deadline,
    },
  };
}
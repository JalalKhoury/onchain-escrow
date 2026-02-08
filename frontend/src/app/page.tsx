"use client";

import {
  useAccount,
  useReadContract,
  useWriteContract,
  useSignTypedData,
} from "wagmi";
import { Signature } from "ethers";

import { EscrowABI } from "@lib/escrowAbi";
import { buildApproveTypedData } from "@lib/eip712";

const ESCROW_ADDRESS = "0xYOUR_ESCROW_ADDRESS_HERE";

export default function Home() {
  const { address, chainId } = useAccount();
  const { writeContract } = useWriteContract();
  const { signTypedDataAsync } = useSignTypedData();

  // ================= READ CONTRACT =================

  const { data: milestoneCount } = useReadContract({
    address: ESCROW_ADDRESS,
    abi: EscrowABI,
    functionName: "milestoneCount",
  });

  const { data: milestone0 } = useReadContract({
    address: ESCROW_ADDRESS,
    abi: EscrowABI,
    functionName: "milestones",
    args: [0n],
  });

  // ================= WRITE CONTRACT =================

  async function requestRelease() {
    writeContract({
      address: ESCROW_ADDRESS,
      abi: EscrowABI,
      functionName: "requestRelease",
      args: [0n],
    });
  }

  async function approveMilestone() {
    writeContract({
      address: ESCROW_ADDRESS,
      abi: EscrowABI,
      functionName: "approveMilestone",
      args: [0n],
    });
  }

  // ================= EIP-712 GASLESS APPROVAL =================

  async function approveWithSignature() {
    if (!chainId) return;

    const deadline = BigInt(
      Math.floor(Date.now() / 1000) + 3600 // 1 hour
    );

    const typedData = buildApproveTypedData(
      chainId,
      ESCROW_ADDRESS,
      0,   // milestoneId
      0n,  // nonce (placeholder – will be on-chain next)
      deadline
    );

    const signature = await signTypedDataAsync(typedData);
    const { v, r, s } = Signature.from(signature);

    // wagmi requires strict hex types
    const rHex = r as `0x${string}`;
    const sHex = s as `0x${string}`;

    writeContract({
      address: ESCROW_ADDRESS,
      abi: EscrowABI,
      functionName: "approveMilestoneWithSig",
      args: [0n, deadline, v, rHex, sHex],
    });
  }

  // ================= UI =================

  return (
    <main style={{ padding: 24 }}>
      <h1>Onchain Escrow</h1>

      <p>Connected: {address ?? "Not connected"}</p>
      <p>Milestones: {milestoneCount?.toString()}</p>

      {milestone0 && (
        <pre>
          {JSON.stringify(
            {
              amount: milestone0[0].toString(),
              released: milestone0[1],
              disputed: milestone0[2],
              deadline: milestone0[3].toString(),
            },
            null,
            2
          )}
        </pre>
      )}

      <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
        <button onClick={requestRelease}>
          Request Release (Freelancer)
        </button>

        <button onClick={approveMilestone}>
          Approve Milestone (Client)
        </button>

        <button onClick={approveWithSignature}>
          Approve via EIP-712 (Gasless)
        </button>
      </div>
    </main>
  );
}
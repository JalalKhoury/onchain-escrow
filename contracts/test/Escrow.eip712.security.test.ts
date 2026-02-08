import { expect } from "chai";
import { ethers } from "hardhat";
import { Escrow, MockERC20 } from "../typechain-types";

describe("Escrow – EIP712 Security", function () {
  async function deployFixture() {
    const [client, freelancer, arbiter, platform, attacker] =
      await ethers.getSigners();

    // Deploy mock ERC20
    const Token = await ethers.getContractFactory("MockERC20");
    const token = (await Token.deploy()) as MockERC20;

    const amount = ethers.parseEther("100");

    // Mint + approve
    await token.mint(client.address, amount);

    const EscrowFactory = await ethers.getContractFactory("Escrow");
    const escrow = (await EscrowFactory.deploy(
      client.address,
      freelancer.address,
      arbiter.address,
      platform.address,
      token.target,
      [amount],
      3600,
      500
    )) as Escrow;

    await token
      .connect(client)
      .approve(await escrow.getAddress(), amount);

    return { escrow, client, freelancer, arbiter, attacker };
  }

  // =============================================================
  // 1. Nonce replay protection
  // =============================================================
  it("reverts when reusing a signature (nonce replay)", async () => {
    const { escrow, client } = await deployFixture();

    const chainId = (await ethers.provider.getNetwork()).chainId;
    const nonce = await escrow.nonces(client.address);
    const deadline = Math.floor(Date.now() / 1000) + 3600;

    const domain = {
      name: "Escrow",
      version: "1",
      chainId,
      verifyingContract: await escrow.getAddress(), // ✅ FIX
    };

    const types = {
      Approve: [
        { name: "milestoneId", type: "uint256" },
        { name: "nonce", type: "uint256" },
        { name: "deadline", type: "uint256" },
      ],
    };

    const value = {
      milestoneId: 0,
      nonce,
      deadline,
    };

    const signature = await client.signTypedData(domain, types, value);
    const { v, r, s } = ethers.Signature.from(signature);

    // First call succeeds
    await escrow.approveMilestoneWithSig(0, deadline, v, r, s);

    // Reuse should fail
    await expect(
      escrow.approveMilestoneWithSig(0, deadline, v, r, s)
    ).to.be.revertedWith("invalid nonce");
  });

  // =============================================================
  // 2. Expired signature
  // =============================================================
  it("reverts when signature is expired", async () => {
    const { escrow, client } = await deployFixture();

    const chainId = (await ethers.provider.getNetwork()).chainId;
    const nonce = await escrow.nonces(client.address);
    const deadline = Math.floor(Date.now() / 1000) - 1;

    const domain = {
      name: "Escrow",
      version: "1",
      chainId,
      verifyingContract: await escrow.getAddress(),
    };

    const types = {
      Approve: [
        { name: "milestoneId", type: "uint256" },
        { name: "nonce", type: "uint256" },
        { name: "deadline", type: "uint256" },
      ],
    };

    const value = { milestoneId: 0, nonce, deadline };

    const signature = await client.signTypedData(domain, types, value);
    const { v, r, s } = ethers.Signature.from(signature);

    await expect(
      escrow.approveMilestoneWithSig(0, deadline, v, r, s)
    ).to.be.revertedWith("signature expired");
  });

  // =============================================================
  // 3. Invalid signer
  // =============================================================
  it("reverts when signature is not from client", async () => {
    const { escrow, attacker } = await deployFixture();

    const chainId = (await ethers.provider.getNetwork()).chainId;
    const deadline = Math.floor(Date.now() / 1000) + 3600;

    const domain = {
      name: "Escrow",
      version: "1",
      chainId,
      verifyingContract: await escrow.getAddress(),
    };

    const types = {
      Approve: [
        { name: "milestoneId", type: "uint256" },
        { name: "nonce", type: "uint256" },
        { name: "deadline", type: "uint256" },
      ],
    };

    const value = {
      milestoneId: 0,
      nonce: 0,
      deadline,
    };

    const signature = await attacker.signTypedData(domain, types, value);
    const { v, r, s } = ethers.Signature.from(signature);

    await expect(
      escrow.approveMilestoneWithSig(0, deadline, v, r, s)
    ).to.be.revertedWith("invalid signer");
  });
});
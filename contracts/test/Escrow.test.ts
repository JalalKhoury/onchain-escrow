import { expect } from "chai";
import { ethers } from "hardhat";
import { EscrowFactory, Escrow } from "../typechain-types";

describe("Escrow (ETH)", function () {
  async function deployFixture() {
    const [client, freelancer, arbiter, platform] =
      await ethers.getSigners();

    const EscrowFactory = await ethers.getContractFactory(
      "EscrowFactory"
    );

    const platformFeeBps = 500; // 5%
    const factory = (await EscrowFactory.deploy(
      platform.address,
      platformFeeBps
    )) as EscrowFactory;

    const milestones = [
      ethers.parseEther("1"),
      ethers.parseEther("2"),
    ];

    const total = milestones[0] + milestones[1];
    const disputeWindow = 60 * 60; // 1 hour

    const tx = await factory
      .connect(client)
      .createEscrow(
        freelancer.address,
        arbiter.address,
        ethers.ZeroAddress,
        milestones,
        disputeWindow,
        { value: total }
      );

    const receipt = await tx.wait();
    const event = receipt!.logs.find(
      (l) => (l as any).fragment?.name === "EscrowCreated"
    ) as any;

    const escrowAddress = event.args.escrow;
    const escrow = (await ethers.getContractAt(
      "Escrow",
      escrowAddress
    )) as Escrow;

    return {
      escrow,
      client,
      freelancer,
      arbiter,
      platform,
      milestones,
      platformFeeBps,
    };
  }

  it("creates escrow with correct roles", async () => {
    const { escrow, client, freelancer, arbiter } =
      await deployFixture();

    expect(await escrow.client()).to.equal(client.address);
    expect(await escrow.freelancer()).to.equal(freelancer.address);
    expect(await escrow.arbiter()).to.equal(arbiter.address);
  });

  it("allows milestone request and approval", async () => {
    const { escrow, client, freelancer } = await deployFixture();

    await escrow.connect(freelancer).requestRelease(0);

    const before = await ethers.provider.getBalance(
      freelancer.address
    );

    await escrow.connect(client).approveMilestone(0);

    const after = await ethers.provider.getBalance(
      freelancer.address
    );

    expect(after).to.be.gt(before);
  });

  it("takes platform fee correctly", async () => {
    const { escrow, client, freelancer, platform } =
      await deployFixture();

    await escrow.connect(freelancer).requestRelease(0);

    const platformBefore = await ethers.provider.getBalance(
      platform.address
    );

    await escrow.connect(client).approveMilestone(0);

    const platformAfter = await ethers.provider.getBalance(
      platform.address
    );

    expect(platformAfter).to.be.gt(platformBefore);
  });

  it("allows dispute and arbiter resolution", async () => {
    const {
      escrow,
      client,
      freelancer,
      arbiter,
      milestones,
    } = await deployFixture();

    await escrow.connect(freelancer).requestRelease(0);
    await escrow.connect(client).disputeMilestone(0);

    const clientRefund = milestones[0] / 2n;
    const freelancerPayout = milestones[0] / 2n;

    await escrow
      .connect(arbiter)
      .resolveDispute(0, clientRefund, freelancerPayout);

    const milestone = await escrow.milestones(0);
    expect(milestone.released).to.equal(true);
  });

  it("prevents non-arbiter from resolving disputes", async () => {
    const { escrow, client, freelancer } =
      await deployFixture();

    await escrow.connect(freelancer).requestRelease(0);
    await escrow.connect(client).disputeMilestone(0);

    await expect(
      escrow
        .connect(client)
        .resolveDispute(0, 0, 0)
    ).to.be.revertedWith("not arbiter");
  });
});
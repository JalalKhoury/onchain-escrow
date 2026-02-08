import { expect } from "chai";
import { ethers } from "hardhat";
import {
  Escrow,
  EscrowFactory,
} from "../typechain-types";
import { MockERC20__factory } from "../typechain-types/factories/contracts";



describe("Escrow (ERC20)", function () {
  async function deployFixture() {
    const [client, freelancer, arbiter, platform] =
      await ethers.getSigners();

    // Deploy token
   const token = await new MockERC20__factory(client).deploy();
    
    // Deploy factory
    const Factory = await ethers.getContractFactory(
      "EscrowFactory"
    );

    const platformFeeBps = 500; // 5%
    const factory = (await Factory.deploy(
      platform.address,
      platformFeeBps
    )) as EscrowFactory;

    const milestones = [
      ethers.parseEther("100"),
      ethers.parseEther("200"),
    ];

    const total =
      milestones[0] + milestones[1];

    // Client approves escrow pull
    await token
      .connect(client)
      .approve(factory.getAddress(), total);

    // Create escrow
    const tx = await factory
      .connect(client)
      .createEscrow(
        freelancer.address,
        arbiter.address,
        await token.getAddress(),
        milestones,
        3600
      );

    const receipt = await tx.wait();
    const event = receipt!.logs.find(
      (l) => (l as any).fragment?.name === "EscrowCreated"
    ) as any;

    const escrow = (await ethers.getContractAt(
      "Escrow",
      event.args.escrow
    )) as Escrow;

    return {
      escrow,
      token,
      client,
      freelancer,
      arbiter,
      platform,
      milestones,
    };
  }

  it("locks ERC20 funds in escrow", async () => {
    const { escrow, token } =
      await deployFixture();

    const balance = await token.balanceOf(
      await escrow.getAddress()
    );

    expect(balance).to.equal(
      ethers.parseEther("300")
    );
  });

  it("releases ERC20 milestone to freelancer", async () => {
    const {
      escrow,
      token,
      freelancer,
      client,
    } = await deployFixture();

    await escrow
      .connect(freelancer)
      .requestRelease(0);

    const before =
      await token.balanceOf(
        freelancer.address
      );

    await escrow
      .connect(client)
      .approveMilestone(0);

    const after =
      await token.balanceOf(
        freelancer.address
      );

    expect(after).to.be.gt(before);
  });

  it("takes platform fee in ERC20", async () => {
    const {
      escrow,
      token,
      platform,
      freelancer,
      client,
    } = await deployFixture();

    await escrow
      .connect(freelancer)
      .requestRelease(0);

    const before =
      await token.balanceOf(
        platform.address
      );

    await escrow
      .connect(client)
      .approveMilestone(0);

    const after =
      await token.balanceOf(
        platform.address
      );

    expect(after).to.be.gt(before);
  });

  it("arbiter resolves ERC20 dispute correctly", async () => {
    const {
      escrow,
      token,
      client,
      freelancer,
      arbiter,
      milestones,
    } = await deployFixture();

    await escrow
      .connect(freelancer)
      .requestRelease(0);

    await escrow
      .connect(client)
      .disputeMilestone(0);

    const half =
      milestones[0] / 2n;

    await escrow
      .connect(arbiter)
      .resolveDispute(
        0,
        half,
        half
      );

    const freelancerBalance =
      await token.balanceOf(
        freelancer.address
      );

    expect(freelancerBalance).to.equal(
      half
    );
  });
});
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./Escrow.sol";

contract EscrowFactory {
  address public immutable platform;
  uint16 public immutable platformFeeBps; // e.g. 250 = 2.5%

  address[] public allEscrows;

  event EscrowCreated(
    address indexed escrow,
    address indexed client,
    address indexed freelancer,
    address arbiter,
    address token,
    uint256 totalAmount
  );

  constructor(address _platform, uint16 _platformFeeBps) {
    require(_platform != address(0), "platform zero");
    require(_platformFeeBps <= 1000, "fee too high"); // max 10%
    platform = _platform;
    platformFeeBps = _platformFeeBps;
  }

  function createEscrow(
    address freelancer,
    address arbiter,
    address token, // address(0) = ETH
    uint256[] calldata milestoneAmounts,
    uint256 disputeWindow
  ) external payable returns (address escrowAddress) {
    require(freelancer != address(0), "freelancer zero");
    require(arbiter != address(0), "arbiter zero");
    require(milestoneAmounts.length > 0, "no milestones");

    uint256 total;
    for (uint256 i = 0; i < milestoneAmounts.length; i++) {
      total += milestoneAmounts[i];
    }

    Escrow escrow = new Escrow{value: msg.value}(
      msg.sender,
      freelancer,
      arbiter,
      platform,
      token,
      milestoneAmounts,
      disputeWindow,
      platformFeeBps
    );

    escrowAddress = address(escrow);
    allEscrows.push(escrowAddress);

    emit EscrowCreated(escrowAddress, msg.sender, freelancer, arbiter, token, total);
  }

  function getEscrowCount() external view returns (uint256) {
    return allEscrows.length;
  }
}

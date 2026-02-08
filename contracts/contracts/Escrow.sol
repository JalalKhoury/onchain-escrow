// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

contract Escrow is ReentrancyGuard, EIP712 {
  enum EscrowState {
    Active,
    Disputed,
    Resolved
  }

  struct Milestone {
    uint256 amount;
    bool released;
    bool disputed;
    uint64 disputeDeadline;
  }

  // ===================== Immutable Config =====================
  address public immutable client;
  address public immutable freelancer;
  address public immutable arbiter;
  address public immutable platform;
  address public immutable token; // address(0) = ETH

  uint16 public immutable platformFeeBps;
  uint256 public immutable disputeWindow;

  // ===================== State =====================
  EscrowState public state;
  Milestone[] public milestones;

  /// @dev Nonce per client for EIP-712 replay protection
  mapping(address => uint256) public nonces;

  // ===================== EIP-712 =====================
  bytes32 public constant APPROVE_TYPEHASH =
    keccak256("Approve(uint256 milestoneId,uint256 nonce,uint256 deadline)");

  // ===================== Modifiers =====================
  modifier onlyClient() {
    require(msg.sender == client, "not client");
    _;
  }

  modifier onlyFreelancer() {
    require(msg.sender == freelancer, "not freelancer");
    _;
  }

  modifier onlyArbiter() {
    require(msg.sender == arbiter, "not arbiter");
    _;
  }

  // ===================== Events =====================
  event MilestoneRequested(uint256 indexed milestoneId);
  event MilestoneApproved(uint256 indexed milestoneId);
  event MilestoneDisputed(uint256 indexed milestoneId);
  event DisputeResolved(
    uint256 indexed milestoneId,
    uint256 clientAmount,
    uint256 freelancerAmount
  );

  // ===================== Constructor =====================
  constructor(
    address _client,
    address _freelancer,
    address _arbiter,
    address _platform,
    address _token,
    uint256[] memory _milestoneAmounts,
    uint256 _disputeWindow,
    uint16 _platformFeeBps
  ) payable EIP712("Escrow", "1") {
    client = _client;
    freelancer = _freelancer;
    arbiter = _arbiter;
    platform = _platform;
    token = _token;
    disputeWindow = _disputeWindow;
    platformFeeBps = _platformFeeBps;

    state = EscrowState.Active;

    uint256 total;
    for (uint256 i = 0; i < _milestoneAmounts.length; i++) {
      milestones.push(
        Milestone({
          amount: _milestoneAmounts[i],
          released: false,
          disputed: false,
          disputeDeadline: 0
        })
      );
      total += _milestoneAmounts[i];
    }

    if (token == address(0)) {
      require(msg.value == total, "ETH value mismatch");
    } else {
      require(msg.value == 0, "no ETH allowed");
      IERC20(token).transferFrom(_client, address(this), total);
    }
  }

  // ===================== Milestones =====================

  function requestRelease(uint256 milestoneId) external onlyFreelancer {
    Milestone storage m = milestones[milestoneId];
    require(!m.released, "already released");
    require(!m.disputed, "in dispute");

    m.disputeDeadline = uint64(block.timestamp + disputeWindow);

    emit MilestoneRequested(milestoneId);
  }

  function approveMilestone(uint256 milestoneId) external onlyClient nonReentrant {
    Milestone storage m = milestones[milestoneId];
    require(!m.released, "already released");
    require(!m.disputed, "in dispute");
    require(block.timestamp <= m.disputeDeadline, "dispute window passed");

    _releaseFunds(m.amount);
    m.released = true;

    emit MilestoneApproved(milestoneId);
  }

  /// ============================================================
  /// 🔐 EIP-712 GASLESS APPROVAL WITH NONCE PROTECTION
  /// ============================================================
  function approveMilestoneWithSig(
    uint256 milestoneId,
    uint256 deadline,
    uint8 v,
    bytes32 r,
    bytes32 s
  ) external nonReentrant {
    require(block.timestamp <= deadline, "signature expired");

    uint256 nonce = nonces[client];

    bytes32 structHash = keccak256(abi.encode(APPROVE_TYPEHASH, milestoneId, nonce, deadline));

    bytes32 digest = _hashTypedDataV4(structHash);

    address signer = ECDSA.recover(digest, v, r, s);
    require(signer == client, "invalid signer");

    // 🔒 consume nonce (replay protection)
    nonces[client]++;

    Milestone storage m = milestones[milestoneId];
    require(!m.released, "already released");
    require(!m.disputed, "in dispute");

    _releaseFunds(m.amount);
    m.released = true;

    emit MilestoneApproved(milestoneId);
  }

  // ===================== Disputes =====================

  function disputeMilestone(uint256 milestoneId) external onlyClient {
    Milestone storage m = milestones[milestoneId];
    require(!m.released, "already released");
    require(block.timestamp <= m.disputeDeadline, "window passed");

    m.disputed = true;
    state = EscrowState.Disputed;

    emit MilestoneDisputed(milestoneId);
  }

  function resolveDispute(
    uint256 milestoneId,
    uint256 clientAmount,
    uint256 freelancerAmount
  ) external onlyArbiter nonReentrant {
    Milestone storage m = milestones[milestoneId];
    require(m.disputed, "not disputed");
    require(clientAmount + freelancerAmount == m.amount, "invalid split");

    state = EscrowState.Active;
    m.released = true;

    _payout(client, clientAmount);
    _payout(freelancer, freelancerAmount);

    emit DisputeResolved(milestoneId, clientAmount, freelancerAmount);
  }

  // ===================== Internal =====================

  function _releaseFunds(uint256 amount) internal {
    uint256 fee = (amount * platformFeeBps) / 10_000;
    uint256 payoutAmount = amount - fee;

    _payout(platform, fee);
    _payout(freelancer, payoutAmount);
  }

  function _payout(address to, uint256 amount) internal {
    if (amount == 0) return;

    if (token == address(0)) {
      (bool ok, ) = to.call{value: amount}("");
      require(ok, "ETH transfer failed");
    } else {
      IERC20(token).transfer(to, amount);
    }
  }

  // ===================== Views =====================

  function milestoneCount() external view returns (uint256) {
    return milestones.length;
  }
}

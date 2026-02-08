# 🧾 Onchain Escrow – Smart Contracts

This package contains the Solidity smart contracts powering the Onchain Escrow system.

## 🏗 Contracts Overview

### Escrow.sol

- Milestone-based escrow payments
- Client / Freelancer / Arbiter roles
- Dispute resolution flow
- Supports ETH and ERC20 payments
- EIP-712 gasless approvals
- Nonce-based replay protection
- Reentrancy protection

### EscrowFactory.sol

- Deploys Escrow contracts
- Sets platform fee and configuration

### MockERC20.sol

- ERC20 token used for testing

---

## 🔐 Security Features

- ReentrancyGuard (OpenZeppelin)
- EIP-712 typed data signatures
- Nonce-based replay protection
- Strict role-based access control

---

## 🧪 Testing

Run all tests:

```bash
pnpm install
pnpm test
```

## 🚀 Deployment

Contracts are designed to be deployed via Hardhat scripts or factory contracts.

Example:

```bash
pnpm hardhat run scripts/deploy.ts --network sepolia
```

```md
## 🛠 Tooling

- Solidity ^0.8.x
- Hardhat
- OpenZeppelin Contracts
- TypeChain
```

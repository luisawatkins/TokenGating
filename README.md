# Token Gating dApp with Rootstock Attestations

A tutorial project demonstrating how to build a token-gated dApp using the Rootstock Attestation Service (RAS). This application uses off-chain attestations to create efficient and private access control systems.

![VIP Access](https://img.shields.io/badge/Rootstock-Attestations-orange)
![License](https://img.shields.io/badge/License-MIT-blue)

## 🎯 Overview

This dApp implements a "VIP Section" where access is granted only to users who hold a specific NFT. Instead of checking the user's wallet balance on-chain every time (which costs gas), the system issues a one-time, verifiable attestation that can be checked cheaply and privately.

### Key Features

- **Off-chain Attestations**: Verify VIP status without repeated on-chain calls
- **Gas Efficient**: One-time NFT check, then use attestations for access
- **Privacy Preserving**: Attestations are verified client-side
- **Time-Limited Access**: Attestations expire after a configurable period

## 🏗️ Architecture

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   React dApp    │────▶│ Attestation      │────▶│   Rootstock     │
│   (Frontend)    │     │ Server (Node.js) │     │   Blockchain    │
└─────────────────┘     └──────────────────┘     └─────────────────┘
        │                       │                        │
        │  1. Connect Wallet    │                        │
        │  2. Request Attest    │  3. Check NFT Balance  │
        │◀──────────────────────│───────────────────────▶│
        │                       │                        │
        │  4. Receive Signed    │                        │
        │     Attestation       │                        │
        │◀──────────────────────│                        │
        │                       │                        │
        │  5. Verify Locally    │                        │
        │     & Grant Access    │                        │
        └───────────────────────┘                        │
```

## 📁 Project Structure

```
TokenGating/
├── contracts/              # Solidity smart contracts
│   └── VIPMembership.sol   # ERC-721 VIP NFT contract
├── scripts/                # Deployment scripts
│   └── deploy.js           # Hardhat deployment script
├── server/                 # Attestation server
│   └── index.js            # Express.js API server
├── client/                 # React frontend
│   ├── src/
│   │   ├── App.jsx         # Main application component
│   │   ├── wagmi.js        # Wallet configuration
│   │   └── contracts/      # Contract ABIs
│   └── package.json
├── test/                   # Test files
│   └── VIPMembership.test.js
├── hardhat.config.js       # Hardhat configuration
└── package.json
```

## 🚀 Getting Started

### Prerequisites

- Node.js v18+ 
- npm or yarn
- A wallet with Rootstock Testnet RBTC (get from [RSK Faucet](https://faucet.rsk.co/))

### Installation

1. **Clone and install dependencies**:
   ```bash
   cd TokenGating
   npm run install:all
   ```

2. **Configure environment**:
   ```bash
   # Copy the example env file and fill in your values
   copy env.example .env
   ```

   Edit `.env` with your configuration:
   ```env
   PRIVATE_KEY=your_private_key_without_0x
   ISSUER_PRIVATE_KEY=your_issuer_private_key
   VIP_NFT_ADDRESS=deployed_contract_address
   ```

3. **Compile contracts**:
   ```bash
   npm run compile
   ```

### Deployment

#### Local Development (Hardhat Network)

1. Start local Hardhat node:
   ```bash
   npm run node
   ```

2. In a new terminal, deploy contracts:
   ```bash
   npm run deploy:local
   ```

#### Rootstock Testnet

1. Ensure you have testnet RBTC
2. Deploy:
   ```bash
   npm run deploy:testnet
   ```

### Running the Application

1. **Start the attestation server**:
   ```bash
   npm run server
   ```

2. **In a new terminal, start the frontend**:
   ```bash
   npm run client
   ```

3. **Or run both together**:
   ```bash
   npm run dev
   ```

4. Open http://localhost:5173 in your browser

## 📖 How It Works

### 1. VIP NFT Contract

The `VIPMembership.sol` contract is a simple ERC-721 that represents VIP membership:

```solidity
contract VIPMembership is ERC721, ERC721Enumerable, Ownable {
    function claimVIP() external {
        require(!hasMinted[msg.sender], "Already claimed");
        _safeMint(msg.sender, ++_tokenIdCounter);
    }
    
    function isVIPMember(address account) external view returns (bool) {
        return balanceOf(account) > 0;
    }
}
```

### 2. Attestation Schema

The attestation follows this structure:

```javascript
{
  schema: "VIPAccessPass",
  version: "1.0.0",
  recipient: "0x...",      // User's address
  issuer: "0x...",         // Server's signing address
  issuedAt: 1699999999,    // Unix timestamp
  expiresAt: 1700086399,   // Expiration timestamp
  data: {
    hasVIPAccess: true,
    accessLevel: "premium",
    features: ["exclusive-content", "early-access", "priority-support"]
  },
  signature: "0x..."       // Server's signature
}
```

### 3. Attestation Flow

1. **User connects wallet** to the dApp
2. **User requests attestation** by clicking "Claim VIP Access"
3. **Server checks** if the user holds a VIP NFT on-chain
4. If verified, **server creates and signs** an attestation
5. **Attestation is stored** in the user's browser (localStorage)
6. **Frontend verifies** the attestation signature locally
7. **VIP content is revealed** without any further blockchain calls

### 4. Verification

Attestations are verified by:
- Checking the signature matches the trusted issuer
- Ensuring the attestation hasn't expired
- Validating the data integrity

```javascript
const messageHash = ethers.solidityPackedKeccak256(
  ["string", "address", "address", "uint256", "uint256", "bool"],
  [schema, recipient, issuer, issuedAt, expiresAt, hasVIPAccess]
);

const recoveredAddress = ethers.verifyMessage(
  ethers.getBytes(messageHash),
  signature
);

// Valid if recoveredAddress === trustedIssuer
```

## 🧪 Testing

Run the test suite:

```bash
npm test
```

Tests cover:
- NFT minting and transfers
- VIP status checking
- Attestation signature creation and verification
- Access control logic

## 🔧 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Server health check |
| `/api/issuer` | GET | Get issuer address |
| `/api/vip-status/:address` | GET | Check if address holds VIP NFT |
| `/api/request-attestation` | POST | Request new attestation |
| `/api/verify-attestation` | POST | Verify attestation validity |
| `/api/attestations/:address` | GET | Get all attestations for address |

## 🔐 Security Considerations

- **Private Keys**: Never commit private keys. Use environment variables.
- **Issuer Key**: The attestation server's private key should be kept secure.
- **Signature Verification**: Always verify signatures client-side.
- **Expiration**: Attestations have a configurable expiration time.
- **Revocation**: Implement revocation for compromised attestations.

## 📚 Resources

- [Rootstock Documentation](https://dev.rootstock.io/)
- [RIF Identity & Attestations](https://www.rifos.org/products/identity)
- [Ethereum Attestation Service](https://attest.org/docs/)
- [OpenZeppelin Contracts](https://docs.openzeppelin.com/contracts/)

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📄 License

This project is licensed under the MIT License.

---

Built with ❤️ for the Rootstock ecosystem


const express = require("express");
const cors = require("cors");
const { ethers } = require("ethers");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Configuration
const ROOTSTOCK_RPC = process.env.ROOTSTOCK_TESTNET_RPC || "https://public-node.testnet.rsk.co";
const VIP_NFT_ADDRESS = process.env.VIP_NFT_ADDRESS;
const ISSUER_PRIVATE_KEY = process.env.ISSUER_PRIVATE_KEY || process.env.PRIVATE_KEY;
const ATTESTATION_VALIDITY_HOURS = parseInt(process.env.ATTESTATION_VALIDITY_HOURS || "24");

// VIP NFT ABI (minimal interface for checking balances)
const VIP_NFT_ABI = [
  "function balanceOf(address owner) view returns (uint256)",
  "function isVIPMember(address account) view returns (bool)",
  "function tokensOfOwner(address owner) view returns (uint256[])"
];

// In-memory attestation store (use database in production)
const attestationStore = new Map();

// Provider and signer setup
let provider;
let issuerSigner;
let vipNFTContract;

function initializeProvider() {
  provider = new ethers.JsonRpcProvider(ROOTSTOCK_RPC);
  
  if (ISSUER_PRIVATE_KEY) {
    issuerSigner = new ethers.Wallet(ISSUER_PRIVATE_KEY, provider);
    console.log("🔑 Issuer address:", issuerSigner.address);
  } else {
    console.warn("⚠️  No ISSUER_PRIVATE_KEY set - using demo mode");
    // Create a random signer for demo purposes
    issuerSigner = ethers.Wallet.createRandom().connect(provider);
    console.log("🔑 Demo issuer address:", issuerSigner.address);
  }

  if (VIP_NFT_ADDRESS && VIP_NFT_ADDRESS !== "0x0000000000000000000000000000000000000000") {
    vipNFTContract = new ethers.Contract(VIP_NFT_ADDRESS, VIP_NFT_ABI, provider);
    console.log("📝 VIP NFT Contract:", VIP_NFT_ADDRESS);
  } else {
    console.warn("⚠️  No VIP_NFT_ADDRESS set - using demo mode (all addresses are VIP)");
  }
}

/**
 * Check if an address holds a VIP NFT
 */
async function checkVIPStatus(address) {
  if (!vipNFTContract) {
    // Demo mode: treat all addresses as VIP
    return { isVIP: true, balance: 1, demoMode: true };
  }

  try {
    const balance = await vipNFTContract.balanceOf(address);
    return { 
      isVIP: balance > 0n, 
      balance: Number(balance),
      demoMode: false 
    };
  } catch (error) {
    console.error("Error checking VIP status:", error.message);
    return { isVIP: false, balance: 0, error: error.message };
  }
}

/**
 * Create a signed attestation for VIP access
 * This creates an off-chain, verifiable credential that can be checked without on-chain calls
 */
async function createAttestation(recipientAddress) {
  const expiresAt = Math.floor(Date.now() / 1000) + (ATTESTATION_VALIDITY_HOURS * 3600);
  const issuedAt = Math.floor(Date.now() / 1000);
  
  // Create the attestation data structure
  const attestationData = {
    schema: "VIPAccessPass",
    version: "1.0.0",
    recipient: recipientAddress.toLowerCase(),
    issuer: issuerSigner.address.toLowerCase(),
    issuedAt: issuedAt,
    expiresAt: expiresAt,
    data: {
      hasVIPAccess: true,
      accessLevel: "premium",
      features: ["exclusive-content", "early-access", "priority-support"]
    }
  };

  // Create the message hash for signing
  const messageHash = ethers.solidityPackedKeccak256(
    ["string", "address", "address", "uint256", "uint256", "bool"],
    [
      attestationData.schema,
      attestationData.recipient,
      attestationData.issuer,
      attestationData.issuedAt,
      attestationData.expiresAt,
      attestationData.data.hasVIPAccess
    ]
  );

  // Sign the attestation
  const signature = await issuerSigner.signMessage(ethers.getBytes(messageHash));

  // Generate a unique attestation ID
  const attestationId = ethers.keccak256(
    ethers.solidityPacked(
      ["address", "uint256", "bytes32"],
      [recipientAddress, issuedAt, messageHash]
    )
  );

  const attestation = {
    id: attestationId,
    ...attestationData,
    messageHash: messageHash,
    signature: signature
  };

  // Store the attestation
  attestationStore.set(attestationId, attestation);

  return attestation;
}

/**
 * Verify an attestation signature and validity
 */
function verifyAttestation(attestation) {
  try {
    // Check expiration
    const now = Math.floor(Date.now() / 1000);
    if (attestation.expiresAt < now) {
      return { valid: false, reason: "Attestation has expired" };
    }

    // Recreate the message hash
    const messageHash = ethers.solidityPackedKeccak256(
      ["string", "address", "address", "uint256", "uint256", "bool"],
      [
        attestation.schema,
        attestation.recipient,
        attestation.issuer,
        attestation.issuedAt,
        attestation.expiresAt,
        attestation.data.hasVIPAccess
      ]
    );

    // Verify the signature
    const recoveredAddress = ethers.verifyMessage(
      ethers.getBytes(messageHash),
      attestation.signature
    );

    if (recoveredAddress.toLowerCase() !== attestation.issuer.toLowerCase()) {
      return { valid: false, reason: "Invalid signature" };
    }

    // Verify the issuer is our trusted issuer
    if (recoveredAddress.toLowerCase() !== issuerSigner.address.toLowerCase()) {
      return { valid: false, reason: "Untrusted issuer" };
    }

    return { 
      valid: true, 
      issuer: recoveredAddress,
      expiresAt: attestation.expiresAt,
      timeRemaining: attestation.expiresAt - now
    };
  } catch (error) {
    return { valid: false, reason: error.message };
  }
}

// ============ API Routes ============

/**
 * Health check endpoint
 */
app.get("/health", (req, res) => {
  res.json({ 
    status: "ok", 
    issuer: issuerSigner?.address,
    vipContract: VIP_NFT_ADDRESS || "demo-mode",
    network: ROOTSTOCK_RPC
  });
});

/**
 * Get issuer information
 */
app.get("/api/issuer", (req, res) => {
  res.json({
    address: issuerSigner.address,
    network: "rootstock-testnet"
  });
});

/**
 * Check VIP status for an address
 */
app.get("/api/vip-status/:address", async (req, res) => {
  try {
    const { address } = req.params;
    
    if (!ethers.isAddress(address)) {
      return res.status(400).json({ error: "Invalid address" });
    }

    const status = await checkVIPStatus(address);
    res.json(status);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * Request a VIP access attestation
 * This endpoint verifies NFT ownership and issues an off-chain attestation
 */
app.post("/api/request-attestation", async (req, res) => {
  try {
    const { address, signature, message } = req.body;

    if (!ethers.isAddress(address)) {
      return res.status(400).json({ error: "Invalid address" });
    }

    // Verify the user owns this address by checking their signature
    if (signature && message) {
      try {
        const recoveredAddress = ethers.verifyMessage(message, signature);
        if (recoveredAddress.toLowerCase() !== address.toLowerCase()) {
          return res.status(401).json({ error: "Signature verification failed" });
        }
      } catch (e) {
        return res.status(401).json({ error: "Invalid signature" });
      }
    }

    // Check if user holds VIP NFT
    const vipStatus = await checkVIPStatus(address);
    
    if (!vipStatus.isVIP) {
      return res.status(403).json({ 
        error: "Access denied",
        reason: "You must hold a VIP NFT to receive an attestation",
        balance: vipStatus.balance
      });
    }

    // Create and return the attestation
    const attestation = await createAttestation(address);
    
    console.log(`✅ Attestation issued to ${address}`);
    
    res.json({
      success: true,
      attestation: attestation,
      message: "VIP attestation issued successfully",
      demoMode: vipStatus.demoMode
    });
  } catch (error) {
    console.error("Error issuing attestation:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Verify an existing attestation
 */
app.post("/api/verify-attestation", (req, res) => {
  try {
    const { attestation } = req.body;

    if (!attestation) {
      return res.status(400).json({ error: "Attestation required" });
    }

    const verification = verifyAttestation(attestation);
    res.json(verification);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * Get stored attestation by ID
 */
app.get("/api/attestation/:id", (req, res) => {
  const { id } = req.params;
  const attestation = attestationStore.get(id);
  
  if (!attestation) {
    return res.status(404).json({ error: "Attestation not found" });
  }

  const verification = verifyAttestation(attestation);
  res.json({ attestation, verification });
});

/**
 * Get all attestations for an address
 */
app.get("/api/attestations/:address", (req, res) => {
  const { address } = req.params;
  const normalizedAddress = address.toLowerCase();
  
  const attestations = [];
  attestationStore.forEach((att) => {
    if (att.recipient === normalizedAddress) {
      const verification = verifyAttestation(att);
      attestations.push({ attestation: att, verification });
    }
  });

  res.json({ attestations });
});

/**
 * Revoke an attestation (issuer only - simplified)
 */
app.post("/api/revoke-attestation", (req, res) => {
  const { attestationId, issuerSignature } = req.body;
  
  // In production, verify the issuer signature
  const attestation = attestationStore.get(attestationId);
  
  if (!attestation) {
    return res.status(404).json({ error: "Attestation not found" });
  }

  // Mark as revoked by setting expiration to past
  attestation.expiresAt = 0;
  attestation.revoked = true;
  attestationStore.set(attestationId, attestation);

  res.json({ success: true, message: "Attestation revoked" });
});

// Initialize and start server
initializeProvider();

app.listen(PORT, () => {
  console.log("\n" + "═".repeat(50));
  console.log("🚀 Token Gating Attestation Server");
  console.log("═".repeat(50));
  console.log(`📍 Server running on http://localhost:${PORT}`);
  console.log(`🔗 Network: ${ROOTSTOCK_RPC}`);
  console.log(`⏱️  Attestation validity: ${ATTESTATION_VALIDITY_HOURS} hours`);
  console.log("═".repeat(50) + "\n");
});

module.exports = app;


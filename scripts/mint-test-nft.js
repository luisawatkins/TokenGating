const hre = require("hardhat");
require("dotenv").config();

async function main() {
  console.log("🎨 Minting Test VIP NFT");
  console.log("━".repeat(50));

  const [deployer] = await hre.ethers.getSigners();
  console.log("📍 Minter address:", deployer.address);

  // Get contract address from deployments or env
  let contractAddress = process.env.VIP_NFT_ADDRESS;
  
  if (!contractAddress || contractAddress === "0x0000000000000000000000000000000000000000") {
    // Try to load from deployments
    try {
      const fs = require("fs");
      const path = require("path");
      const deploymentPath = path.join(__dirname, "../deployments", `${hre.network.name}.json`);
      const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
      contractAddress = deployment.contracts.VIPMembership.address;
    } catch (e) {
      console.error("❌ No contract address found. Deploy the contract first.");
      process.exit(1);
    }
  }

  console.log("📝 VIP Contract:", contractAddress);

  // Attach to deployed contract
  const VIPMembership = await hre.ethers.getContractFactory("VIPMembership");
  const vipMembership = VIPMembership.attach(contractAddress);

  // Check current balance
  const balanceBefore = await vipMembership.balanceOf(deployer.address);
  console.log("📊 Current balance:", balanceBefore.toString());

  // Check if already minted via claim
  const hasMinted = await vipMembership.hasMinted(deployer.address);
  
  if (hasMinted) {
    console.log("⚠️  Address has already claimed a VIP NFT");
    
    // Try owner mint instead
    const owner = await vipMembership.owner();
    if (owner.toLowerCase() === deployer.address.toLowerCase()) {
      console.log("🔑 You are the owner, minting via mintVIP...");
      const tx = await vipMembership.mintVIP(deployer.address);
      await tx.wait();
      console.log("✅ Minted via owner function");
    } else {
      console.log("❌ Cannot mint: already claimed and not owner");
      process.exit(1);
    }
  } else {
    // Claim VIP
    console.log("🎁 Claiming VIP NFT...");
    const tx = await vipMembership.claimVIP();
    console.log("⏳ Transaction submitted:", tx.hash);
    await tx.wait();
    console.log("✅ Transaction confirmed!");
  }

  // Check new balance
  const balanceAfter = await vipMembership.balanceOf(deployer.address);
  console.log("📊 New balance:", balanceAfter.toString());

  // Get token IDs
  const tokens = await vipMembership.tokensOfOwner(deployer.address);
  console.log("🎫 Your VIP Token IDs:", tokens.map(t => t.toString()).join(", "));

  // Check VIP status
  const isVIP = await vipMembership.isVIPMember(deployer.address);
  console.log("👑 VIP Status:", isVIP ? "✅ Active" : "❌ Not VIP");

  console.log("\n" + "━".repeat(50));
  console.log("🎉 Minting complete!");
  console.log("━".repeat(50));
  console.log("\nYou can now request an attestation from the dApp!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Minting failed:", error);
    process.exit(1);
  });


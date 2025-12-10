const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("🚀 Starting deployment to", hre.network.name);
  console.log("━".repeat(50));

  const [deployer] = await hre.ethers.getSigners();
  console.log("📍 Deployer address:", deployer.address);
  
  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("💰 Account balance:", hre.ethers.formatEther(balance), "RBTC");
  console.log("━".repeat(50));

  // Deploy VIPMembership contract
  console.log("\n📝 Deploying VIPMembership contract...");
  const VIPMembership = await hre.ethers.getContractFactory("VIPMembership");
  const vipMembership = await VIPMembership.deploy();
  
  await vipMembership.waitForDeployment();
  const contractAddress = await vipMembership.getAddress();
  
  console.log("✅ VIPMembership deployed to:", contractAddress);

  // Verify deployment
  const owner = await vipMembership.owner();
  console.log("👤 Contract owner:", owner);
  
  const maxSupply = await vipMembership.MAX_SUPPLY();
  console.log("📊 Max supply:", maxSupply.toString());

  // Save deployment info
  const deploymentInfo = {
    network: hre.network.name,
    chainId: hre.network.config.chainId,
    contracts: {
      VIPMembership: {
        address: contractAddress,
        deployer: deployer.address,
        deployedAt: new Date().toISOString()
      }
    }
  };

  const deploymentsDir = path.join(__dirname, "../deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }

  const deploymentPath = path.join(deploymentsDir, `${hre.network.name}.json`);
  fs.writeFileSync(deploymentPath, JSON.stringify(deploymentInfo, null, 2));
  console.log("\n💾 Deployment info saved to:", deploymentPath);

  // Copy ABI to client
  const clientAbiDir = path.join(__dirname, "../client/src/contracts");
  if (!fs.existsSync(clientAbiDir)) {
    fs.mkdirSync(clientAbiDir, { recursive: true });
  }

  const artifact = await hre.artifacts.readArtifact("VIPMembership");
  const clientAbiPath = path.join(clientAbiDir, "VIPMembership.json");
  fs.writeFileSync(clientAbiPath, JSON.stringify({
    address: contractAddress,
    abi: artifact.abi
  }, null, 2));
  console.log("📋 ABI copied to client:", clientAbiPath);

  console.log("\n" + "━".repeat(50));
  console.log("🎉 Deployment complete!");
  console.log("━".repeat(50));
  
  console.log("\n📋 Next steps:");
  console.log("1. Update your .env file with VIP_NFT_ADDRESS=" + contractAddress);
  console.log("2. Start the attestation server: npm run server");
  console.log("3. Start the frontend: npm run client");

  return { vipMembership, address: contractAddress };
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });


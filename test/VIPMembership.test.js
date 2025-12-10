const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("VIPMembership", function () {
  let vipMembership;
  let owner;
  let user1;
  let user2;
  let users;

  beforeEach(async function () {
    [owner, user1, user2, ...users] = await ethers.getSigners();
    
    const VIPMembership = await ethers.getContractFactory("VIPMembership");
    vipMembership = await VIPMembership.deploy();
    await vipMembership.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set the correct name and symbol", async function () {
      expect(await vipMembership.name()).to.equal("VIPMembership");
      expect(await vipMembership.symbol()).to.equal("VIP");
    });

    it("Should set the deployer as owner", async function () {
      expect(await vipMembership.owner()).to.equal(owner.address);
    });

    it("Should have max supply of 10000", async function () {
      expect(await vipMembership.MAX_SUPPLY()).to.equal(10000);
    });

    it("Should start with zero minted tokens", async function () {
      expect(await vipMembership.totalMinted()).to.equal(0);
    });
  });

  describe("Minting - Owner", function () {
    it("Should allow owner to mint to any address", async function () {
      await vipMembership.mintVIP(user1.address);
      expect(await vipMembership.balanceOf(user1.address)).to.equal(1);
      expect(await vipMembership.ownerOf(1)).to.equal(user1.address);
    });

    it("Should emit VIPMinted event", async function () {
      await expect(vipMembership.mintVIP(user1.address))
        .to.emit(vipMembership, "VIPMinted")
        .withArgs(user1.address, 1);
    });

    it("Should increment token counter", async function () {
      await vipMembership.mintVIP(user1.address);
      await vipMembership.mintVIP(user2.address);
      expect(await vipMembership.totalMinted()).to.equal(2);
    });

    it("Should reject minting from non-owner", async function () {
      await expect(
        vipMembership.connect(user1).mintVIP(user2.address)
      ).to.be.revertedWithCustomError(vipMembership, "OwnableUnauthorizedAccount");
    });
  });

  describe("Claiming VIP", function () {
    it("Should allow user to claim one VIP NFT", async function () {
      await vipMembership.connect(user1).claimVIP();
      expect(await vipMembership.balanceOf(user1.address)).to.equal(1);
    });

    it("Should mark address as having minted", async function () {
      expect(await vipMembership.hasMinted(user1.address)).to.equal(false);
      await vipMembership.connect(user1).claimVIP();
      expect(await vipMembership.hasMinted(user1.address)).to.equal(true);
    });

    it("Should reject second claim from same address", async function () {
      await vipMembership.connect(user1).claimVIP();
      await expect(
        vipMembership.connect(user1).claimVIP()
      ).to.be.revertedWith("Already claimed");
    });

    it("Should allow different users to claim", async function () {
      await vipMembership.connect(user1).claimVIP();
      await vipMembership.connect(user2).claimVIP();
      expect(await vipMembership.balanceOf(user1.address)).to.equal(1);
      expect(await vipMembership.balanceOf(user2.address)).to.equal(1);
    });
  });

  describe("Batch Minting", function () {
    it("Should allow owner to batch mint", async function () {
      const recipients = [user1.address, user2.address];
      await vipMembership.batchMintVIP(recipients);
      
      expect(await vipMembership.balanceOf(user1.address)).to.equal(1);
      expect(await vipMembership.balanceOf(user2.address)).to.equal(1);
      expect(await vipMembership.totalMinted()).to.equal(2);
    });

    it("Should reject batch mint from non-owner", async function () {
      const recipients = [user1.address, user2.address];
      await expect(
        vipMembership.connect(user1).batchMintVIP(recipients)
      ).to.be.revertedWithCustomError(vipMembership, "OwnableUnauthorizedAccount");
    });
  });

  describe("VIP Status Checking", function () {
    it("Should return true for VIP holders", async function () {
      await vipMembership.mintVIP(user1.address);
      expect(await vipMembership.isVIPMember(user1.address)).to.equal(true);
    });

    it("Should return false for non-VIP holders", async function () {
      expect(await vipMembership.isVIPMember(user1.address)).to.equal(false);
    });

    it("Should return tokens of owner", async function () {
      await vipMembership.mintVIP(user1.address);
      await vipMembership.mintVIP(user1.address);
      
      const tokens = await vipMembership.tokensOfOwner(user1.address);
      expect(tokens.length).to.equal(2);
      expect(tokens[0]).to.equal(1);
      expect(tokens[1]).to.equal(2);
    });
  });

  describe("Transfers", function () {
    it("Should allow transfer between users", async function () {
      await vipMembership.mintVIP(user1.address);
      
      await vipMembership.connect(user1).transferFrom(user1.address, user2.address, 1);
      
      expect(await vipMembership.balanceOf(user1.address)).to.equal(0);
      expect(await vipMembership.balanceOf(user2.address)).to.equal(1);
      expect(await vipMembership.ownerOf(1)).to.equal(user2.address);
    });

    it("Should update VIP status after transfer", async function () {
      await vipMembership.mintVIP(user1.address);
      expect(await vipMembership.isVIPMember(user1.address)).to.equal(true);
      
      await vipMembership.connect(user1).transferFrom(user1.address, user2.address, 1);
      
      expect(await vipMembership.isVIPMember(user1.address)).to.equal(false);
      expect(await vipMembership.isVIPMember(user2.address)).to.equal(true);
    });
  });
});

describe("Token Gating System", function () {
  let vipMembership;
  let owner;
  let vipHolder;
  let nonHolder;
  let issuer;

  beforeEach(async function () {
    [owner, vipHolder, nonHolder, issuer] = await ethers.getSigners();
    
    const VIPMembership = await ethers.getContractFactory("VIPMembership");
    vipMembership = await VIPMembership.deploy();
    await vipMembership.waitForDeployment();
    
    // Mint VIP to holder
    await vipMembership.mintVIP(vipHolder.address);
  });

  describe("Attestation Simulation", function () {
    it("Should verify VIP holder can receive attestation", async function () {
      const balance = await vipMembership.balanceOf(vipHolder.address);
      expect(balance).to.be.gt(0);
      
      // Simulate attestation creation
      const expiresAt = Math.floor(Date.now() / 1000) + 86400;
      const messageHash = ethers.solidityPackedKeccak256(
        ["string", "address", "address", "uint256"],
        ["VIPAccessPass", vipHolder.address, issuer.address, expiresAt]
      );
      
      const signature = await issuer.signMessage(ethers.getBytes(messageHash));
      expect(signature).to.not.be.null;
      
      // Verify signature
      const recoveredAddress = ethers.verifyMessage(ethers.getBytes(messageHash), signature);
      expect(recoveredAddress).to.equal(issuer.address);
    });

    it("Should reject attestation for non-holders", async function () {
      const balance = await vipMembership.balanceOf(nonHolder.address);
      expect(balance).to.equal(0);
      
      // Non-holder should not receive attestation
      const isVIP = await vipMembership.isVIPMember(nonHolder.address);
      expect(isVIP).to.equal(false);
    });

    it("Should verify attestation signature integrity", async function () {
      const expiresAt = Math.floor(Date.now() / 1000) + 86400;
      const issuedAt = Math.floor(Date.now() / 1000);
      
      const messageHash = ethers.solidityPackedKeccak256(
        ["string", "address", "address", "uint256", "uint256", "bool"],
        ["VIPAccessPass", vipHolder.address, issuer.address, issuedAt, expiresAt, true]
      );
      
      const signature = await issuer.signMessage(ethers.getBytes(messageHash));
      
      // Verify correct signer
      const recoveredAddress = ethers.verifyMessage(ethers.getBytes(messageHash), signature);
      expect(recoveredAddress).to.equal(issuer.address);
      
      // Tampered message should recover different address
      const tamperedHash = ethers.solidityPackedKeccak256(
        ["string", "address", "address", "uint256", "uint256", "bool"],
        ["VIPAccessPass", nonHolder.address, issuer.address, issuedAt, expiresAt, true]
      );
      
      const tamperedRecovery = ethers.verifyMessage(ethers.getBytes(tamperedHash), signature);
      expect(tamperedRecovery).to.not.equal(issuer.address);
    });
  });
});


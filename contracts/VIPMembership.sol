// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title VIPMembership
 * @dev ERC-721 NFT contract for VIP membership tokens
 * @notice This contract serves as the access token for the token gating system
 * Users who hold this NFT can claim VIP attestations for off-chain access verification
 */
contract VIPMembership is ERC721, ERC721Enumerable, Ownable {
    uint256 private _tokenIdCounter;
    uint256 public constant MAX_SUPPLY = 10000;
    
    // Mapping to track if an address has ever minted
    mapping(address => bool) public hasMinted;
    
    // Events
    event VIPMinted(address indexed to, uint256 indexed tokenId);
    event VIPBurned(address indexed from, uint256 indexed tokenId);

    constructor() ERC721("VIPMembership", "VIP") Ownable(msg.sender) {
        _tokenIdCounter = 0;
    }

    /**
     * @dev Mint a VIP NFT to a specified address (owner only)
     * @param to The address to receive the NFT
     */
    function mintVIP(address to) external onlyOwner {
        require(_tokenIdCounter < MAX_SUPPLY, "Max supply reached");
        _tokenIdCounter++;
        _safeMint(to, _tokenIdCounter);
        emit VIPMinted(to, _tokenIdCounter);
    }

    /**
     * @dev Allow users to claim one free VIP NFT (for testing purposes)
     * Each address can only claim once
     */
    function claimVIP() external {
        require(!hasMinted[msg.sender], "Already claimed");
        require(_tokenIdCounter < MAX_SUPPLY, "Max supply reached");
        
        hasMinted[msg.sender] = true;
        _tokenIdCounter++;
        _safeMint(msg.sender, _tokenIdCounter);
        emit VIPMinted(msg.sender, _tokenIdCounter);
    }

    /**
     * @dev Batch mint VIP NFTs to multiple addresses (owner only)
     * @param recipients Array of addresses to receive NFTs
     */
    function batchMintVIP(address[] calldata recipients) external onlyOwner {
        require(_tokenIdCounter + recipients.length <= MAX_SUPPLY, "Would exceed max supply");
        
        for (uint256 i = 0; i < recipients.length; i++) {
            _tokenIdCounter++;
            _safeMint(recipients[i], _tokenIdCounter);
            emit VIPMinted(recipients[i], _tokenIdCounter);
        }
    }

    /**
     * @dev Check if an address holds any VIP NFT
     * @param account The address to check
     * @return bool True if the address holds at least one VIP NFT
     */
    function isVIPMember(address account) external view returns (bool) {
        return balanceOf(account) > 0;
    }

    /**
     * @dev Get total number of minted tokens
     * @return uint256 Current token count
     */
    function totalMinted() external view returns (uint256) {
        return _tokenIdCounter;
    }

    /**
     * @dev Get all token IDs owned by an address
     * @param owner The address to query
     * @return uint256[] Array of token IDs
     */
    function tokensOfOwner(address owner) external view returns (uint256[] memory) {
        uint256 tokenCount = balanceOf(owner);
        uint256[] memory tokens = new uint256[](tokenCount);
        
        for (uint256 i = 0; i < tokenCount; i++) {
            tokens[i] = tokenOfOwnerByIndex(owner, i);
        }
        
        return tokens;
    }

    // Required overrides for ERC721Enumerable
    function _update(address to, uint256 tokenId, address auth)
        internal
        override(ERC721, ERC721Enumerable)
        returns (address)
    {
        return super._update(to, tokenId, auth);
    }

    function _increaseBalance(address account, uint128 value)
        internal
        override(ERC721, ERC721Enumerable)
    {
        super._increaseBalance(account, value);
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC721Enumerable)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}


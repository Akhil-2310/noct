// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import "@fhenixprotocol/cofhe-contracts/FHE.sol";
import "./interfaces/INoctPayments.sol";
import "./interfaces/INoctShield.sol";

/**
 * @title NoctPayments
 * @notice User-facing payments module backed by real shielded assets.
 */
contract NoctPayments is INoctPayments {
    uint8 public constant ASSET_USDC = 0;
    uint8 public constant ASSET_ETH = 1;

    euint64 private immutable ZERO;

    address public owner;
    mapping(address => bool) public authorizedModules;
    mapping(uint8 => INoctShield) public shields;
    mapping(address => mapping(uint8 => euint64)) private _walletBalances;

    event ShieldedToken(address indexed user, uint8 asset, uint256 underlyingAmount);
    event ShieldedNative(address indexed user, uint256 underlyingAmount);
    event UnshieldRequested(address indexed user, uint8 asset, bytes32 claimHash);
    event UnshieldClaimed(address indexed user, uint8 asset, address indexed to, uint64 amount);
    event Transferred(address indexed from, address indexed to, uint8 asset);
    event ModuleAuthorized(address indexed module, bool authorized);
    event ShieldRegistered(uint8 indexed asset, address shield);

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    modifier onlyModule() {
        require(authorizedModules[msg.sender], "Not authorized module");
        _;
    }

    constructor() {
        owner = msg.sender;
        ZERO = FHE.asEuint64(0);
        FHE.allowThis(ZERO);
    }

    function setAuthorizedModule(address module, bool authorized) external onlyOwner {
        authorizedModules[module] = authorized;
        emit ModuleAuthorized(module, authorized);
    }

    function registerShield(uint8 asset, address shield) external onlyOwner {
        shields[asset] = INoctShield(shield);
        emit ShieldRegistered(asset, shield);
    }

    function _grantAccess(euint64 value, address user) internal {
        FHE.allowThis(value);
        FHE.allow(value, user);
    }

    function _creditWallet(address user, uint8 asset, euint64 amount) internal {
        _walletBalances[user][asset] = FHE.add(_walletBalances[user][asset], amount);
        _grantAccess(_walletBalances[user][asset], user);
    }

    function _debitWalletInternal(
        address user,
        uint8 asset,
        euint64 amount
    ) internal returns (euint64 debited) {
        euint64 balance = _walletBalances[user][asset];
        ebool sufficient = FHE.gte(balance, amount);
        debited = FHE.select(sufficient, amount, ZERO);
        _walletBalances[user][asset] = FHE.sub(balance, debited);
        _grantAccess(_walletBalances[user][asset], user);
        FHE.allowThis(debited);
        FHE.allow(debited, msg.sender);
    }

    /// @notice Shield ERC20 (e.g. mUSDC) into a confidential Noct wallet balance.
    function shieldToken(uint8 asset, uint256 underlyingAmount) external {
        INoctShield shield = shields[asset];
        require(address(shield) != address(0), "Shield not registered");

        euint64 shielded = shield.shield(msg.sender, msg.sender, underlyingAmount);
        _creditWallet(msg.sender, asset, shielded);
        emit ShieldedToken(msg.sender, asset, underlyingAmount);
    }

    /// @notice Shield native ETH (wrapped to WETH internally) into a confidential balance.
    function shieldEth() external payable {
        INoctShield shield = shields[ASSET_ETH];
        require(address(shield) != address(0), "ETH shield not registered");
        require(msg.value > 0, "Invalid amount");

        euint64 shielded = shield.shieldNative{value: msg.value}(msg.sender);
        _creditWallet(msg.sender, ASSET_ETH, shielded);
        emit ShieldedNative(msg.sender, msg.value);
    }

    /// @notice Confidential transfer between Noct wallets (same asset).
    function transferPrivate(
        address to,
        uint8 asset,
        InEuint64 calldata encryptedAmount
    ) external {
        require(to != address(0) && to != msg.sender, "Invalid recipient");

        INoctShield shield = shields[asset];
        require(address(shield) != address(0), "Shield not registered");

        euint64 amount = FHE.asEuint64(encryptedAmount);
        euint64 debited = _debitWalletInternal(msg.sender, asset, amount);

        FHE.allow(debited, address(shield));
        shield.confidentialTransferFrom(msg.sender, to, debited);
        _creditWallet(to, asset, debited);

        emit Transferred(msg.sender, to, asset);
    }

    /// @notice Begin unshielding: burns confidential wallet balance and creates a claim.
    function requestUnshield(uint8 asset, InEuint64 calldata encryptedAmount) external returns (bytes32 claimHash) {
        INoctShield shield = shields[asset];
        require(address(shield) != address(0), "Shield not registered");

        euint64 amount = FHE.asEuint64(encryptedAmount);
        euint64 debited = _debitWalletInternal(msg.sender, asset, amount);

        FHE.allow(debited, address(shield));
        claimHash = shield.unshieldFrom(msg.sender, msg.sender, debited);
        emit UnshieldRequested(msg.sender, asset, claimHash);
    }

    /// @notice Complete unshield with off-chain decryption proof.
    function claimUnshield(
        uint8 asset,
        bytes32 claimHash,
        uint64 plaintext,
        bytes calldata signature
    ) external {
        INoctShield shield = shields[asset];
        require(address(shield) != address(0), "Shield not registered");

        shield.claimUnshielded(claimHash, plaintext, signature);
        emit UnshieldClaimed(msg.sender, asset, msg.sender, plaintext);
    }

    function debitWallet(
        address user,
        address to,
        uint8 asset,
        euint64 amount
    ) external onlyModule returns (euint64 debited) {
        debited = _debitWalletInternal(user, asset, amount);

        INoctShield shield = shields[asset];
        if (address(shield) != address(0)) {
            FHE.allow(debited, address(shield));
            shield.confidentialTransferFrom(user, to, debited);
        }
    }

    function creditWallet(address user, uint8 asset, euint64 amount) external onlyModule {
        _creditWallet(user, asset, amount);
    }

    function creditWalletFrom(
        address holder,
        address user,
        uint8 asset,
        euint64 amount
    ) external onlyModule {
        INoctShield shield = shields[asset];
        require(address(shield) != address(0), "Shield not registered");

        FHE.allow(amount, address(shield));
        shield.confidentialTransferFrom(holder, user, amount);
        _creditWallet(user, asset, amount);
    }

    function getWalletBalance(uint8 asset) external view returns (euint64) {
        return _walletBalances[msg.sender][asset];
    }

    function getShield(uint8 asset) external view returns (address) {
        return address(shields[asset]);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import "@fhenixprotocol/cofhe-contracts/FHE.sol";
import "./interfaces/INoctPayments.sol";
import "./interfaces/INoctLending.sol";
import "./NoctInterestEngine.sol";

/**
 * @title NoctLending
 * @notice Encrypted liquidity pools and supplier positions.
 */
contract NoctLending is INoctLending {
    euint64 private immutable ZERO;

    INoctPayments public payments;
    NoctInterestEngine public interestEngine;
    address public owner;
    address public borrowingModule;

    mapping(address => mapping(uint8 => euint64)) private _supplied;
    mapping(uint8 => euint64) private _poolLiquidity;

    event Supplied(address indexed user, uint8 asset);
    event SupplyWithdrawn(address indexed user, uint8 asset);

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    modifier onlyBorrowing() {
        require(msg.sender == borrowingModule, "Not borrowing module");
        _;
    }

    constructor(address paymentsAddress) {
        owner = msg.sender;
        payments = INoctPayments(paymentsAddress);
        ZERO = FHE.asEuint64(0);
        FHE.allowThis(ZERO);
    }

    function setBorrowingModule(address module) external onlyOwner {
        borrowingModule = module;
    }

    function setInterestEngine(address engine) external onlyOwner {
        interestEngine = NoctInterestEngine(engine);
    }

    function _grantAccess(euint64 value, address user) internal {
        FHE.allowThis(value);
        FHE.allow(value, user);
    }

    function _accrueSupply(address user, uint8 asset) internal {
        if (address(interestEngine) == address(0)) return;

        euint64 supplied = _supplied[user][asset];
        if (!FHE.isInitialized(supplied)) {
            FHE.allow(ZERO, address(interestEngine));
            interestEngine.accrueSupplyInterest(user, asset, ZERO);
            return;
        }

        FHE.allow(supplied, address(interestEngine));
        euint64 updated = interestEngine.accrueSupplyInterest(user, asset, supplied);
        euint64 interest = FHE.sub(updated, supplied);

        FHE.allowThis(interest);
        _supplied[user][asset] = updated;
        _poolLiquidity[asset] = FHE.add(_poolLiquidity[asset], interest);
        FHE.allowThis(_poolLiquidity[asset]);
        _grantAccess(_supplied[user][asset], user);
    }

    function accrueSupplyPosition(uint8 asset) external {
        _accrueSupply(msg.sender, asset);
    }

    function supply(uint8 asset, InEuint64 calldata encryptedAmount) external {
        _accrueSupply(msg.sender, asset);

        euint64 amount = FHE.asEuint64(encryptedAmount);
        FHE.allow(amount, address(payments));
        euint64 debited = payments.debitWallet(msg.sender, address(this), asset, amount);

        _supplied[msg.sender][asset] = FHE.add(_supplied[msg.sender][asset], debited);
        _poolLiquidity[asset] = FHE.add(_poolLiquidity[asset], debited);
        FHE.allowThis(_poolLiquidity[asset]);

        _grantAccess(_supplied[msg.sender][asset], msg.sender);
        emit Supplied(msg.sender, asset);
    }

    function withdrawSupply(uint8 asset, InEuint64 calldata encryptedAmount) external {
        _accrueSupply(msg.sender, asset);

        euint64 amount = FHE.asEuint64(encryptedAmount);
        euint64 suppliedBal = _supplied[msg.sender][asset];
        ebool sufficient = FHE.gte(suppliedBal, amount);
        euint64 withdrawn = FHE.select(sufficient, amount, ZERO);
        FHE.allowThis(withdrawn);

        _supplied[msg.sender][asset] = FHE.sub(suppliedBal, withdrawn);
        _poolLiquidity[asset] = FHE.sub(_poolLiquidity[asset], withdrawn);
        FHE.allowThis(_poolLiquidity[asset]);

        FHE.allow(withdrawn, address(payments));
        payments.creditWalletFrom(address(this), msg.sender, asset, withdrawn);

        _grantAccess(_supplied[msg.sender][asset], msg.sender);
        emit SupplyWithdrawn(msg.sender, asset);
    }

    function poolLiquidity(uint8 asset) external view returns (euint64) {
        return _poolLiquidity[asset];
    }

    function constrainByLiquidity(uint8 asset, euint64 amount) external onlyBorrowing returns (euint64 drawable) {
        euint64 poolBal = _poolLiquidity[asset];
        ebool sufficient = FHE.gte(poolBal, amount);
        drawable = FHE.select(sufficient, amount, ZERO);
        FHE.allowThis(drawable);
        FHE.allow(drawable, msg.sender);
    }

    function reducePoolLiquidity(uint8 asset, euint64 amount) external onlyBorrowing {
        _poolLiquidity[asset] = FHE.sub(_poolLiquidity[asset], amount);
        FHE.allowThis(_poolLiquidity[asset]);
    }

    function increasePoolLiquidity(uint8 asset, euint64 amount) external onlyBorrowing {
        _poolLiquidity[asset] = FHE.add(_poolLiquidity[asset], amount);
        FHE.allowThis(_poolLiquidity[asset]);
    }

    function getSupplied(uint8 asset) external view returns (euint64) {
        return _supplied[msg.sender][asset];
    }
}

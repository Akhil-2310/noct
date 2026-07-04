// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import "@fhenixprotocol/cofhe-contracts/FHE.sol";
import "./interfaces/INoctPayments.sol";
import "./interfaces/INoctLending.sol";
import "./NoctRiskEngine.sol";
import "./NoctInterestEngine.sol";

/**
 * @title NoctBorrowing
 * @notice Encrypted collateral, debt, and borrow/repay flows.
 */
contract NoctBorrowing {
    uint8 public constant COLLATERAL_ASSET = 0;

    euint64 private immutable ZERO;

    INoctPayments public payments;
    INoctLending public lending;
    NoctRiskEngine public riskEngine;
    NoctInterestEngine public interestEngine;
    address public owner;

    mapping(address => mapping(uint8 => euint64)) private _collateral;
    mapping(address => mapping(uint8 => euint64)) private _borrowed;

    event CollateralAdded(address indexed user, uint8 asset);
    event Borrowed(address indexed user, uint8 asset);
    event Repaid(address indexed user, uint8 asset);

    constructor(address paymentsAddress, address lendingAddress, address riskEngineAddress) {
        owner = msg.sender;
        payments = INoctPayments(paymentsAddress);
        lending = INoctLending(lendingAddress);
        riskEngine = NoctRiskEngine(riskEngineAddress);
        ZERO = FHE.asEuint64(0);
        FHE.allowThis(ZERO);
    }

    function setInterestEngine(address engine) external {
        require(msg.sender == owner, "Not owner");
        interestEngine = NoctInterestEngine(engine);
    }

    function _grantAccess(euint64 value, address user) internal {
        FHE.allowThis(value);
        FHE.allow(value, user);
    }

    function _accrueBorrow(address user, uint8 asset) internal {
        if (address(interestEngine) == address(0)) return;

        euint64 debt = _borrowed[user][asset];
        if (!FHE.isInitialized(debt)) {
            FHE.allow(ZERO, address(interestEngine));
            interestEngine.accrueBorrowInterest(user, asset, ZERO);
            return;
        }

        FHE.allow(debt, address(interestEngine));
        _borrowed[user][asset] = interestEngine.accrueBorrowInterest(user, asset, debt);
        _grantAccess(_borrowed[user][asset], user);
    }

    function accrueBorrowPosition(uint8 asset) external {
        _accrueBorrow(msg.sender, asset);
    }

    function addCollateral(uint8 asset, InEuint64 calldata encryptedAmount) external {
        euint64 amount = FHE.asEuint64(encryptedAmount);
        FHE.allow(amount, address(payments));
        euint64 debited = payments.debitWallet(msg.sender, address(this), asset, amount);

        _collateral[msg.sender][asset] = FHE.add(_collateral[msg.sender][asset], debited);
        _grantAccess(_collateral[msg.sender][asset], msg.sender);
        emit CollateralAdded(msg.sender, asset);
    }

    function borrow(uint8 asset, InEuint64 calldata encryptedAmount) external {
        _accrueBorrow(msg.sender, asset);

        euint64 amount = FHE.asEuint64(encryptedAmount);
        euint64 collateralVal = _collateral[msg.sender][COLLATERAL_ASSET];
        euint64 currentDebt = _borrowed[msg.sender][asset];
        if (!FHE.isInitialized(currentDebt)) {
            currentDebt = ZERO;
        }

        FHE.allow(collateralVal, address(riskEngine));
        FHE.allow(currentDebt, address(riskEngine));
        FHE.allow(amount, address(riskEngine));
        euint64 afterRisk = riskEngine.maxBorrowAmount(collateralVal, currentDebt, amount);

        FHE.allow(afterRisk, address(lending));
        euint64 borrowedAmt = lending.constrainByLiquidity(asset, afterRisk);

        _borrowed[msg.sender][asset] = FHE.add(currentDebt, borrowedAmt);

        FHE.allow(borrowedAmt, address(lending));
        lending.reducePoolLiquidity(asset, borrowedAmt);

        FHE.allow(borrowedAmt, address(payments));
        payments.creditWalletFrom(address(lending), msg.sender, asset, borrowedAmt);

        _grantAccess(_borrowed[msg.sender][asset], msg.sender);
        emit Borrowed(msg.sender, asset);
    }

    function repay(uint8 asset, InEuint64 calldata encryptedAmount) external {
        _accrueBorrow(msg.sender, asset);

        euint64 amount = FHE.asEuint64(encryptedAmount);
        euint64 debt = _borrowed[msg.sender][asset];
        euint64 repaid = FHE.select(FHE.gte(debt, amount), amount, debt);

        FHE.allow(repaid, address(payments));
        euint64 debited = payments.debitWallet(msg.sender, address(lending), asset, repaid);

        _borrowed[msg.sender][asset] = FHE.sub(debt, debited);

        FHE.allow(debited, address(lending));
        lending.increasePoolLiquidity(asset, debited);

        _grantAccess(_borrowed[msg.sender][asset], msg.sender);
        emit Repaid(msg.sender, asset);
    }

    function getCollateral(uint8 asset) external view returns (euint64) {
        return _collateral[msg.sender][asset];
    }

    function getBorrowed(uint8 asset) external view returns (euint64) {
        return _borrowed[msg.sender][asset];
    }
}

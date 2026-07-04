// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import "@fhenixprotocol/cofhe-contracts/FHE.sol";

/**
 * @title NoctRiskEngine
 * @notice Encrypted LTV and borrowing limit checks.
 */
contract NoctRiskEngine {
    uint8 public constant COLLATERAL_ASSET = 0;

    euint64 private immutable ZERO;
    euint64 private immutable LTV_BPS;
    euint64 private immutable BPS_DENOM;

    address public owner;
    mapping(address => bool) public authorizedCallers;

    event CallerAuthorized(address indexed caller, bool authorized);

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    modifier onlyAuthorized() {
        require(authorizedCallers[msg.sender], "Not authorized caller");
        _;
    }

    constructor() {
        owner = msg.sender;
        ZERO = FHE.asEuint64(0);
        LTV_BPS = FHE.asEuint64(7500);
        BPS_DENOM = FHE.asEuint64(10000);

        FHE.allowThis(ZERO);
        FHE.allowThis(LTV_BPS);
        FHE.allowThis(BPS_DENOM);
    }

    function setAuthorizedCaller(address caller, bool authorized) external onlyOwner {
        authorizedCallers[caller] = authorized;
        emit CallerAuthorized(caller, authorized);
    }

    /**
     * @dev Returns the borrow amount allowed by encrypted LTV constraints.
     * Caller must grant this contract access to the encrypted inputs.
     */
    function maxBorrowAmount(
        euint64 collateralVal,
        euint64 currentDebt,
        euint64 requestedAmount
    ) external onlyAuthorized returns (euint64 allowed) {
        euint64 borrowPower = FHE.div(FHE.mul(collateralVal, LTV_BPS), BPS_DENOM);
        euint64 newDebt = FHE.add(currentDebt, requestedAmount);
        ebool withinLimit = FHE.gte(borrowPower, newDebt);
        allowed = FHE.select(withinLimit, requestedAmount, ZERO);

        FHE.allowThis(allowed);
        FHE.allow(allowed, msg.sender);
    }
}

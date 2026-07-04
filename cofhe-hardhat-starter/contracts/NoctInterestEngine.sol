// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import "@fhenixprotocol/cofhe-contracts/FHE.sol";

/**
 * @title NoctInterestEngine
 * @notice Lazy encrypted interest accrual for suppliers and borrowers.
 * @dev Timestamps and rates are plaintext; balances stay encrypted.
 */
contract NoctInterestEngine {
    uint256 public constant SECONDS_PER_YEAR = 365 days;
    uint64 public constant BPS_DENOM = 10000;

    euint64 private immutable ZERO;
    euint64 private immutable BPS_E;

    address public owner;
    mapping(address => bool) public authorizedCallers;

    mapping(uint8 => uint64) public supplyRateBps;
    mapping(uint8 => uint64) public borrowRateBps;

    mapping(address => mapping(uint8 => uint256)) public lastSupplyAccrual;
    mapping(address => mapping(uint8 => uint256)) public lastBorrowAccrual;

    event CallerAuthorized(address indexed caller, bool authorized);
    event SupplyRateUpdated(uint8 indexed asset, uint64 rateBps);
    event BorrowRateUpdated(uint8 indexed asset, uint64 rateBps);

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
        BPS_E = FHE.asEuint64(BPS_DENOM);
        FHE.allowThis(ZERO);
        FHE.allowThis(BPS_E);

        // USDC (0): 5% supply / 10% borrow APY
        supplyRateBps[0] = 500;
        borrowRateBps[0] = 1000;
        // ETH (1): 4% supply / 8% borrow APY
        supplyRateBps[1] = 400;
        borrowRateBps[1] = 800;
    }

    function setAuthorizedCaller(address caller, bool authorized) external onlyOwner {
        authorizedCallers[caller] = authorized;
        emit CallerAuthorized(caller, authorized);
    }

    function setSupplyRateBps(uint8 asset, uint64 rateBps) external onlyOwner {
        supplyRateBps[asset] = rateBps;
        emit SupplyRateUpdated(asset, rateBps);
    }

    function setBorrowRateBps(uint8 asset, uint64 rateBps) external onlyOwner {
        borrowRateBps[asset] = rateBps;
        emit BorrowRateUpdated(asset, rateBps);
    }

    function accrueSupplyInterest(address user, uint8 asset, euint64 balance) external onlyAuthorized returns (euint64) {
        (euint64 updated, uint256 timestamp) = _accrue(balance, lastSupplyAccrual[user][asset], supplyRateBps[asset]);
        lastSupplyAccrual[user][asset] = timestamp;
        FHE.allowThis(updated);
        FHE.allow(updated, msg.sender);
        FHE.allow(updated, user);
        return updated;
    }

    function accrueBorrowInterest(address user, uint8 asset, euint64 balance) external onlyAuthorized returns (euint64) {
        (euint64 updated, uint256 timestamp) = _accrue(balance, lastBorrowAccrual[user][asset], borrowRateBps[asset]);
        lastBorrowAccrual[user][asset] = timestamp;
        FHE.allowThis(updated);
        FHE.allow(updated, msg.sender);
        FHE.allow(updated, user);
        return updated;
    }

    function _accrue(
        euint64 balance,
        uint256 lastUpdate,
        uint64 rateBps
    ) internal returns (euint64 updated, uint256 timestamp) {
        timestamp = block.timestamp;

        if (rateBps == 0) {
            updated = balance;
            if (lastUpdate == 0) {
                // Anchor timestamp on first touch even with zero balance.
            }
            return (updated, timestamp);
        }

        if (lastUpdate == 0) {
            updated = balance;
            return (updated, timestamp);
        }

        uint256 elapsed = timestamp - lastUpdate;
        if (elapsed == 0) {
            updated = balance;
            return (updated, timestamp);
        }

        // factorBps = rateBps * elapsed / SECONDS_PER_YEAR (e.g. 500 bps for a full year at 5% APY)
        uint256 factorBps = (uint256(rateBps) * elapsed) / SECONDS_PER_YEAR;
        if (factorBps == 0) {
            updated = balance;
            return (updated, timestamp);
        }

        require(factorBps <= type(uint64).max, "Interest factor overflow");

        euint64 interest = FHE.div(FHE.mul(balance, FHE.asEuint64(uint64(factorBps))), BPS_E);
        updated = FHE.add(balance, interest);
        FHE.allowThis(updated);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import "@fhenixprotocol/cofhe-contracts/FHE.sol";

interface INoctPayments {
    function debitWallet(
        address user,
        address to,
        uint8 asset,
        euint64 amount
    ) external returns (euint64 debited);

    function creditWallet(address user, uint8 asset, euint64 amount) external;

    function creditWalletFrom(address holder, address user, uint8 asset, euint64 amount) external;

    function getShield(uint8 asset) external view returns (address);
}

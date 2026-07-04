// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import "@fhenixprotocol/cofhe-contracts/FHE.sol";

interface INoctShield {
    function shield(
        address from,
        address to,
        uint256 underlyingAmount
    ) external returns (euint64 confidentialAmount);

    function shieldNative(address to) external payable returns (euint64 confidentialAmount);

    function confidentialTransfer(address to, InEuint64 calldata encryptedAmount) external returns (euint64 transferred);

    function confidentialTransferFrom(
        address from,
        address to,
        euint64 amount
    ) external returns (euint64 transferred);

    function confidentialBalanceOf(address account) external view returns (euint64);

    function unshield(address to, InEuint64 calldata encryptedAmount) external returns (bytes32 claimHash);

    function unshieldFrom(
        address from,
        address to,
        euint64 amount
    ) external returns (bytes32 claimHash);

    function claimUnshielded(bytes32 claimHash, uint64 plaintext, bytes calldata signature) external;

    function setOperator(address operator, uint256 until) external;

    function isOperator(address holder, address operator) external view returns (bool);
}

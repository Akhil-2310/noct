// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import "@fhenixprotocol/cofhe-contracts/FHE.sol";

interface INoctLending {
    function poolLiquidity(uint8 asset) external view returns (euint64);

    function constrainByLiquidity(uint8 asset, euint64 amount) external returns (euint64 drawable);

    function reducePoolLiquidity(uint8 asset, euint64 amount) external;

    function increasePoolLiquidity(uint8 asset, euint64 amount) external;
}

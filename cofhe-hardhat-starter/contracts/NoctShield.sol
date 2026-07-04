// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@fhenixprotocol/cofhe-contracts/FHE.sol";
import "./NoctWETH.sol";
import "./interfaces/INoctShield.sol";

/**
 * @title NoctShield
 * @notice FHERC20-style confidential token backed by ERC20 or native ETH (via WETH).
 * Confidential amounts use `rate` to convert between underlying units and uint64 handles.
 */
contract NoctShield is INoctShield {
    using SafeERC20 for IERC20;

    euint64 private immutable ZERO;

    IERC20 public immutable underlying;
    NoctWETH public immutable weth;
    bool public immutable isNative;
    uint256 public immutable rate;
    address public immutable paymentsOperator;

    mapping(address => euint64) private _balances;
    mapping(address => mapping(address => uint256)) public operators;

    struct Claim {
        address to;
        bool claimed;
    }

    mapping(bytes32 => Claim) public claims;

    event Shielded(address indexed account, uint256 underlyingAmount, uint64 confidentialAmount);
    event UnshieldRequested(address indexed account, address indexed to, bytes32 claimHash);
    event UnshieldClaimed(address indexed account, address indexed to, uint64 amount);
    event ConfidentialTransfer(address indexed from, address indexed to);
    event OperatorSet(address indexed holder, address indexed operator, uint256 until);

    constructor(
        IERC20 underlyingToken,
        NoctWETH wethToken,
        bool nativeAsset,
        uint256 conversionRate,
        address paymentsOperatorAddress
    ) {
        underlying = underlyingToken;
        weth = wethToken;
        isNative = nativeAsset;
        rate = conversionRate;
        paymentsOperator = paymentsOperatorAddress;
        ZERO = FHE.asEuint64(0);
        FHE.allowThis(ZERO);
    }

    function _grantAccess(euint64 value, address user) internal {
        FHE.allowThis(value);
        FHE.allow(value, user);
    }

    function _toUnderlying(uint64 confidentialAmount) internal view returns (uint256) {
        return uint256(confidentialAmount) * rate;
    }

    function _pullUnderlying(address from, uint256 amount) internal {
        if (isNative) {
            revert("Use shieldNative");
        }
        underlying.safeTransferFrom(from, address(this), amount);
    }

    function _pushUnderlying(address to, uint256 amount) internal {
        if (isNative) {
            weth.withdraw(amount);
            payable(to).transfer(amount);
            return;
        }
        underlying.safeTransfer(to, amount);
    }

    modifier onlyPaymentsOperator() {
        require(msg.sender == paymentsOperator, "Not payments operator");
        _;
    }

    function setOperator(address operator, uint256 until) external {
        operators[msg.sender][operator] = until;
        emit OperatorSet(msg.sender, operator, until);
    }

    function isOperator(address holder, address operator) external view returns (bool) {
        return operators[holder][operator] >= block.timestamp;
    }

    function shield(
        address from,
        address to,
        uint256 underlyingAmount
    ) external onlyPaymentsOperator returns (euint64 confidentialAmount) {
        require(!isNative, "Use shieldNative");
        require(from != address(0) && to != address(0), "Invalid address");
        require(underlyingAmount > 0, "Invalid amount");
        require(underlyingAmount % rate == 0, "Amount not divisible by rate");

        _pullUnderlying(from, underlyingAmount);

        uint64 amount = uint64(underlyingAmount / rate);
        confidentialAmount = FHE.asEuint64(amount);

        _balances[to] = FHE.add(_balances[to], confidentialAmount);
        _grantAccess(_balances[to], to);
        FHE.allow(confidentialAmount, paymentsOperator);

        emit Shielded(to, underlyingAmount, amount);
    }

    function shieldNative(address to) external payable onlyPaymentsOperator returns (euint64 confidentialAmount) {
        require(isNative, "Not native asset");
        require(to != address(0), "Invalid recipient");
        require(msg.value > 0, "Invalid amount");
        require(msg.value % rate == 0, "Amount not divisible by rate");

        weth.deposit{value: msg.value}();

        uint64 amount = uint64(msg.value / rate);
        confidentialAmount = FHE.asEuint64(amount);

        _balances[to] = FHE.add(_balances[to], confidentialAmount);
        _grantAccess(_balances[to], to);
        FHE.allow(confidentialAmount, paymentsOperator);

        emit Shielded(to, msg.value, amount);
    }

    function confidentialTransfer(
        address to,
        InEuint64 calldata encryptedAmount
    ) external returns (euint64 transferred) {
        require(to != address(0) && to != msg.sender, "Invalid recipient");

        euint64 amount = FHE.asEuint64(encryptedAmount);
        euint64 senderBal = _balances[msg.sender];
        ebool sufficient = FHE.gte(senderBal, amount);
        transferred = FHE.select(sufficient, amount, ZERO);

        _balances[msg.sender] = FHE.sub(senderBal, transferred);
        _balances[to] = FHE.add(_balances[to], transferred);

        _grantAccess(_balances[msg.sender], msg.sender);
        _grantAccess(_balances[to], to);
        _grantAccess(_balances[to], msg.sender);

        emit ConfidentialTransfer(msg.sender, to);
    }

    function confidentialTransferFrom(
        address from,
        address to,
        euint64 amount
    ) external returns (euint64 transferred) {
        require(from != address(0) && to != address(0), "Invalid address");
        require(
            from == msg.sender ||
                operators[from][msg.sender] >= block.timestamp ||
                msg.sender == paymentsOperator,
            "Not operator"
        );

        euint64 senderBal = _balances[from];
        ebool sufficient = FHE.gte(senderBal, amount);
        transferred = FHE.select(sufficient, amount, ZERO);

        _balances[from] = FHE.sub(senderBal, transferred);
        _balances[to] = FHE.add(_balances[to], transferred);

        _grantAccess(_balances[from], from);
        _grantAccess(_balances[to], to);
        FHE.allowThis(transferred);
        FHE.allow(transferred, msg.sender);

        emit ConfidentialTransfer(from, to);
    }

    function confidentialBalanceOf(address account) external view returns (euint64) {
        return _balances[account];
    }

    function unshield(address to, InEuint64 calldata encryptedAmount) external returns (bytes32 claimHash) {
        if (to == address(0)) {
            to = msg.sender;
        }

        euint64 amount = FHE.asEuint64(encryptedAmount);
        euint64 senderBal = _balances[msg.sender];
        ebool sufficient = FHE.gte(senderBal, amount);
        euint64 burned = FHE.select(sufficient, amount, ZERO);

        _balances[msg.sender] = FHE.sub(senderBal, burned);
        _grantAccess(_balances[msg.sender], msg.sender);

        FHE.allowPublic(burned);
        claimHash = bytes32(euint64.unwrap(burned));

        claims[claimHash] = Claim({to: to, claimed: false});

        emit UnshieldRequested(msg.sender, to, claimHash);
    }

    function unshieldFrom(
        address from,
        address to,
        euint64 amount
    ) external onlyPaymentsOperator returns (bytes32 claimHash) {
        if (to == address(0)) {
            to = from;
        }

        euint64 senderBal = _balances[from];
        ebool sufficient = FHE.gte(senderBal, amount);
        euint64 burned = FHE.select(sufficient, amount, ZERO);

        _balances[from] = FHE.sub(senderBal, burned);
        _grantAccess(_balances[from], from);

        FHE.allowPublic(burned);
        claimHash = bytes32(euint64.unwrap(burned));

        claims[claimHash] = Claim({to: to, claimed: false});

        emit UnshieldRequested(from, to, claimHash);
    }

    function claimUnshielded(bytes32 claimHash, uint64 plaintext, bytes calldata signature) external {
        Claim storage claim = claims[claimHash];
        require(claim.to != address(0), "Claim not found");
        require(!claim.claimed, "Already claimed");
        require(
            FHE.verifyDecryptResult(uint256(claimHash), uint256(plaintext), signature),
            "Invalid proof"
        );

        claim.claimed = true;
        _pushUnderlying(claim.to, _toUnderlying(plaintext));

        emit UnshieldClaimed(msg.sender, claim.to, plaintext);
    }
}

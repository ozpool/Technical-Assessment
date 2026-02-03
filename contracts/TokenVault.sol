// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/**
 * @title TokenVault
 * @notice A secure vault contract for depositing and withdrawing ERC20 tokens
 * @dev Implements pausable functionality and reentrancy protection
 */
contract TokenVault is Ownable, Pausable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    // user => token => balance
    mapping(address => mapping(address => uint256)) private userBalances;

    // token => total deposited amount
    mapping(address => uint256) private totalDeposits;

    /**
     * @notice Emitted when a user deposits tokens
     */
    event Deposit(address indexed user, address indexed token, uint256 amount);

    /**
     * @notice Emitted when a user withdraws tokens
     */
    event Withdrawn(
        address indexed user,
        address indexed token,
        uint256 amount
    );

    /**
     * @notice Emitted when owner sweeps tokens
     */
    event TokenSwept(address indexed token, address indexed to, uint256 amount);

    error InvalidAmount();
    error InvalidTokenAddress();
    error InsufficientBalance();
    error InsufficientAllowance();

    constructor() Ownable(msg.sender) {}

    /**
     * @notice Deposit ERC20 tokens into the vault
     * @param token Address of the ERC20 token to deposit
     * @param amount Amount of tokens to deposit
     * @dev Requires token approval before calling this function
     */
    function deposit(
        address token,
        uint256 amount
    ) external whenNotPaused nonReentrant {
        if (amount == 0) revert InvalidAmount();
        if (token == address(0)) revert InvalidTokenAddress();

        uint256 beforeBalance = IERC20(token).balanceOf(address(this));

        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);

        uint256 received = IERC20(token).balanceOf(address(this)) -
            beforeBalance;

        userBalances[msg.sender][token] += received;
        totalDeposits[token] += received;

        emit Deposit(msg.sender, token, received);
    }

    /**
     * @notice Withdraw ERC20 tokens from the vault
     * @param token Address of the ERC20 token to withdraw
     * @param amount Amount of tokens to withdraw
     */
    function withdraw(
        address token,
        uint256 amount
    ) external whenNotPaused nonReentrant {
        if (amount == 0) revert InvalidAmount();
        if (token == address(0)) revert InvalidTokenAddress();

        uint256 balance = userBalances[msg.sender][token];
        if (balance < amount) revert InsufficientBalance();

        unchecked {
            userBalances[msg.sender][token] = balance - amount;
        }

        totalDeposits[token] -= amount;

        // Transfer tokens from vault to user
        IERC20(token).safeTransfer(msg.sender, amount);

        emit Withdrawn(msg.sender, token, amount);
    }

    /**
     * @notice Pause the contract (only owner)
     * @dev Disables deposits and withdrawals
     */
    function pause() external onlyOwner {
        _pause();
    }

    /**
     * @notice Unpause the contract (only owner)
     * @dev Re-enables deposits and withdrawals
     */
    function unpause() external onlyOwner {
        _unpause();
    }

    /**
     * @notice Get user's balance for a specific token (Bonus feature)
     * @param user Address of the user
     * @param token Address of the ERC20 token
     * @return Balance of the user for the specified token
     */
    function balanceOf(
        address user,
        address token
    ) external view returns (uint256) {
        return userBalances[user][token];
    }

    /**
     * @notice Get total deposits for a specific token (Bonus feature)
     * @param token Address of the ERC20 token
     * @return Total amount deposited for the specified token
     */
    function getTotalDeposits(address token) external view returns (uint256) {
        return totalDeposits[token];
    }

    /**
     * @notice Emergency function to sweep tokens from vault (onlyOwner)
     * @param token ERC20 token address
     * @param to Receiver address
     * @param amount Amount to sweep
     */
    function sweepOutToken(
        address token,
        address to,
        uint256 amount
    ) external onlyOwner nonReentrant {
        if (token == address(0)) revert InvalidTokenAddress();
        if (to == address(0)) revert InvalidTokenAddress();
        if (amount == 0) revert InvalidAmount();

        uint256 balance = IERC20(token).balanceOf(address(this));
        if (balance < amount) revert InsufficientBalance();

        IERC20(token).safeTransfer(to, amount);

        emit TokenSwept(token, to, amount);
    }
}

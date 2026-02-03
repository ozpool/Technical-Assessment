const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture } = require("@nomicfoundation/hardhat-toolbox/network-helpers");


describe("TokenVault", function () {
    // Fixture to deploy contracts and setup initial state
    async function deployTokenVaultFixture() {
        // Get signers
        const [owner, user1, user2, user3] = await ethers.getSigners();

        // Deploy MockERC20 tokens
        const MockERC20 = await ethers.getContractFactory("MockERC20");
        const token1 = await MockERC20.deploy("Token1", "TK1", ethers.parseEther("1000000"));
        const token2 = await MockERC20.deploy("Token2", "TK2", ethers.parseEther("1000000"));

        // Deploy TokenVault
        const TokenVault = await ethers.getContractFactory("TokenVault");
        const vault = await TokenVault.deploy();

        // Transfer tokens to users for testing
        await token1.transfer(user1.address, ethers.parseEther("1000"));
        await token1.transfer(user2.address, ethers.parseEther("1000"));
        await token2.transfer(user1.address, ethers.parseEther("500"));

        return { vault, token1, token2, owner, user1, user2, user3 };
    }

    describe("Deployment", function () {
        it("Should set the correct owner", async function () {
            const { vault, owner } = await loadFixture(deployTokenVaultFixture);
            expect(await vault.owner()).to.equal(owner.address);
        });

        it("Should start unpaused", async function () {
            const { vault } = await loadFixture(deployTokenVaultFixture);
            expect(await vault.paused()).to.be.false;
        });
    });

    describe("Deposits", function () {
        it("Should allow users to deposit tokens", async function () {
            const { vault, token1, user1 } = await loadFixture(deployTokenVaultFixture);

            const depositAmount = ethers.parseEther("100");

            // Approve vault to spend tokens
            await token1.connect(user1).approve(await vault.getAddress(), depositAmount);

            // Deposit tokens
            const tx = await vault.connect(user1).deposit(await token1.getAddress(), depositAmount);

            // Wait for transaction to be mined and get receipt
            tx.wait();

            await expect(tx)
                .to.emit(vault, "Deposit")
                .withArgs(user1.address, await token1.getAddress(), depositAmount);

            // Check balances
            expect(await vault.balanceOf(user1.address, await token1.getAddress())).to.equal(depositAmount);
            expect(await vault.getTotalDeposits(await token1.getAddress())).to.equal(depositAmount);

            const vaultBalance = await token1.balanceOf(vault.getAddress());
            expect(vaultBalance).to.equal(await vault.getTotalDeposits(token1));
        });

        it("Should handle deposits from multiple users", async function () {
            const { vault, token1, user1, user2 } = await loadFixture(deployTokenVaultFixture);

            const amount1 = ethers.parseEther("100");
            const amount2 = ethers.parseEther("200");

            // User1 deposits
            await token1.connect(user1).approve(await vault.getAddress(), amount1);
            await vault.connect(user1).deposit(await token1.getAddress(), amount1);

            // User2 deposits
            await token1.connect(user2).approve(await vault.getAddress(), amount2);
            await vault.connect(user2).deposit(await token1.getAddress(), amount2);

            // Check individual balances
            expect(await vault.balanceOf(user1.address, await token1.getAddress())).to.equal(amount1);
            expect(await vault.balanceOf(user2.address, await token1.getAddress())).to.equal(amount2);

            // Check total deposits
            expect(await vault.getTotalDeposits(await token1.getAddress())).to.equal(amount1 + amount2);
        });

        it("Should handle multiple token deposits", async function () {
            const { vault, token1, token2, user1 } = await loadFixture(deployTokenVaultFixture);

            const amount1 = ethers.parseEther("100");
            const amount2 = ethers.parseEther("50");

            // Deposit token1
            await token1.connect(user1).approve(await vault.getAddress(), amount1);
            await vault.connect(user1).deposit(await token1.getAddress(), amount1);

            // Deposit token2
            await token2.connect(user1).approve(await vault.getAddress(), amount2);
            await vault.connect(user1).deposit(await token2.getAddress(), amount2);

            // Check balances for both tokens
            expect(await vault.balanceOf(user1.address, await token1.getAddress())).to.equal(amount1);
            expect(await vault.balanceOf(user1.address, await token2.getAddress())).to.equal(amount2);
        });

        it("Should revert when user has insufficient token balance", async function () {
            const { vault, token1, user3 } = await loadFixture(deployTokenVaultFixture);

            const depositAmount = ethers.parseEther("100");

            // user3 has NO token1 balance
            expect(await token1.balanceOf(user3.address)).to.equal(0);

            // Approve anyway
            await token1.connect(user3).approve(await vault.getAddress(), depositAmount);

            // Try to deposit
            await expect(
                vault.connect(user3).deposit(await token1.getAddress(), depositAmount)
            ).to.be.reverted // ERC20: transfer amount exceeds balance
        });


        it("Should revert when depositing zero amount", async function () {
            const { vault, token1, user1 } = await loadFixture(deployTokenVaultFixture);

            await expect(
                vault.connect(user1).deposit(await token1.getAddress(), 0)
            ).to.be.revertedWithCustomError(vault, "InvalidAmount");
        });

        it("Should revert when depositing with zero address token", async function () {
            const { vault, user1 } = await loadFixture(deployTokenVaultFixture);

            await expect(
                vault.connect(user1).deposit(ethers.ZeroAddress, ethers.parseEther("100"))
            ).to.be.revertedWithCustomError(vault, "InvalidTokenAddress");
        });
    });

    describe("Withdrawals", function () {
        it("Should allow users to withdraw deposited tokens", async function () {
            const { vault, token1, user1 } = await loadFixture(deployTokenVaultFixture);

            const depositAmount = ethers.parseEther("100");
            const withdrawAmount = ethers.parseEther("50");

            // Deposit first
            await token1.connect(user1).approve(await vault.getAddress(), depositAmount);
            const tx = await vault.connect(user1).deposit(await token1.getAddress(), depositAmount);

            // Wait for transaction to be mined and get receipt
            await tx.wait();

            // Withdraw
            await expect(vault.connect(user1).withdraw(await token1.getAddress(), withdrawAmount))
                .to.emit(vault, "Withdrawn")
                .withArgs(user1.address, await token1.getAddress(), withdrawAmount);

            // Check remaining balance
            expect(await vault.balanceOf(user1.address, await token1.getAddress())).to.equal(depositAmount - withdrawAmount);
        });

        it("Should allow full withdrawal", async function () {
            const { vault, token1, user1 } = await loadFixture(deployTokenVaultFixture);

            const depositAmount = ethers.parseEther("100");

            // Deposit and withdraw all
            await token1.connect(user1).approve(await vault.getAddress(), depositAmount);
            await vault.connect(user1).deposit(await token1.getAddress(), depositAmount);
            await vault.connect(user1).withdraw(await token1.getAddress(), depositAmount);

            // Check balance is zero
            expect(await vault.balanceOf(user1.address, await token1.getAddress())).to.equal(0);
            expect(await vault.getTotalDeposits(await token1.getAddress())).to.equal(0);
        });

        it("Should revert when withdrawing more than balance", async function () {
            const { vault, token1, user1 } = await loadFixture(deployTokenVaultFixture);

            const depositAmount = ethers.parseEther("100");
            const withdrawAmount = ethers.parseEther("200");

            await token1.connect(user1).approve(await vault.getAddress(), depositAmount);
            await vault.connect(user1).deposit(await token1.getAddress(), depositAmount);

            await expect(
                vault.connect(user1).withdraw(await token1.getAddress(), withdrawAmount)
            ).to.be.revertedWithCustomError(vault, "InsufficientBalance");
        });

        it("Should revert when withdrawing zero amount", async function () {
            const { vault, token1, user1 } = await loadFixture(deployTokenVaultFixture);

            await expect(
                vault.connect(user1).withdraw(await token1.getAddress(), 0)
            ).to.be.revertedWithCustomError(vault, "InvalidAmount");
        });

        it("Should revert when withdrawing with zero address token", async function () {
            const { vault, user1 } = await loadFixture(deployTokenVaultFixture);

            await expect(
                vault.connect(user1).withdraw(ethers.ZeroAddress, ethers.parseEther("100"))
            ).to.be.revertedWithCustomError(vault, "InvalidTokenAddress");
        });
    });

    describe("Sweep Out Token", function () {
        it("Should allow owner to sweep tokens sent directly to user1", async function () {
            const { vault, token1, owner, user1 } = await loadFixture(deployTokenVaultFixture);

            const sweepAmount = ethers.parseEther("50");

            // Simulate someone accidentally sending tokens directly to vault
            await token1.transfer(await vault.getAddress(), sweepAmount);

            // Verify vault received the tokens
            const vaultBalance = await token1.balanceOf(await vault.getAddress());
            expect(vaultBalance).to.equal(sweepAmount);

            // Owner sweeps the tokens
            await expect(vault.connect(owner).sweepOutToken(
                await token1.getAddress(),
                user1.address,
                sweepAmount
            ))
                .to.emit(vault, "TokenSwept")
                .withArgs(await token1.getAddress(), user1.address, sweepAmount);

            // Verify tokens were transferred
            expect(await token1.balanceOf(user1.address)).to.equal(ethers.parseEther("1000") + sweepAmount);
            expect(await token1.balanceOf(await vault.getAddress())).to.equal(0);
        });

        it("Should revert when non-owner tries to sweep tokens", async function () {
            const { vault, token1, user1, user2 } = await loadFixture(deployTokenVaultFixture);

            const sweepAmount = ethers.parseEther("50");

            // Send tokens to vault
            await token1.transfer(await vault.getAddress(), sweepAmount);

            // Non-owner tries to sweep
            await expect(
                vault.connect(user1).sweepOutToken(
                    await token1.getAddress(),
                    user2.address,
                    sweepAmount
                )
            ).to.be.revertedWithCustomError(vault, "OwnableUnauthorizedAccount");
        });
    });


    describe("Pause Functionality", function () {
        it("Should allow owner to pause the contract", async function () {
            const { vault, owner } = await loadFixture(deployTokenVaultFixture);

            await vault.connect(owner).pause();
            expect(await vault.paused()).to.be.true;
        });

        it("Should allow owner to unpause the contract", async function () {
            const { vault, owner } = await loadFixture(deployTokenVaultFixture);

            await vault.connect(owner).pause();
            await vault.connect(owner).unpause();
            expect(await vault.paused()).to.be.false;
        });

        it("Should revert when non-owner tries to pause", async function () {
            const { vault, user1 } = await loadFixture(deployTokenVaultFixture);

            await expect(
                vault.connect(user1).pause()
            ).to.be.revertedWithCustomError(vault, "OwnableUnauthorizedAccount");
        });

        it("Should block deposits when paused", async function () {
            const { vault, token1, user1, owner } = await loadFixture(deployTokenVaultFixture);

            await vault.connect(owner).pause();

            await token1.connect(user1).approve(await vault.getAddress(), ethers.parseEther("100"));

            await expect(
                vault.connect(user1).deposit(await token1.getAddress(), ethers.parseEther("100"))
            ).to.be.revertedWithCustomError(vault, "EnforcedPause");
        });

        it("Should block withdrawals when paused", async function () {
            const { vault, token1, user1, owner } = await loadFixture(deployTokenVaultFixture);

            // Deposit first
            await token1.connect(user1).approve(await vault.getAddress(), ethers.parseEther("100"));
            await vault.connect(user1).deposit(await token1.getAddress(), ethers.parseEther("100"));

            // Pause and try to withdraw
            await vault.connect(owner).pause();

            await expect(
                vault.connect(user1).withdraw(await token1.getAddress(), ethers.parseEther("50"))
            ).to.be.revertedWithCustomError(vault, "EnforcedPause");
        });
    });

    describe("View Functions", function () {
        it("Should return correct user balance", async function () {
            const { vault, token1, user1 } = await loadFixture(deployTokenVaultFixture);

            const depositAmount = ethers.parseEther("100");

            await token1.connect(user1).approve(await vault.getAddress(), depositAmount);
            await vault.connect(user1).deposit(await token1.getAddress(), depositAmount);

            expect(await vault.balanceOf(user1.address, await token1.getAddress())).to.equal(depositAmount);
        });

        it("Should return zero for users with no deposits", async function () {
            const { vault, token1, user3 } = await loadFixture(deployTokenVaultFixture);

            expect(await vault.balanceOf(user3.address, await token1.getAddress())).to.equal(0);
        });

        it("Should return correct total deposits", async function () {
            const { vault, token1, user1, user2 } = await loadFixture(deployTokenVaultFixture);

            const amount1 = ethers.parseEther("100");
            const amount2 = ethers.parseEther("200");

            await token1.connect(user1).approve(await vault.getAddress(), amount1);
            await vault.connect(user1).deposit(await token1.getAddress(), amount1);

            await token1.connect(user2).approve(await vault.getAddress(), amount2);
            await vault.connect(user2).deposit(await token1.getAddress(), amount2);

            expect(await vault.getTotalDeposits(await token1.getAddress())).to.equal(amount1 + amount2);
        });
    });
});

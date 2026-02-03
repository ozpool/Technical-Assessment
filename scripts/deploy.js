const hre = require("hardhat");

async function main() {
  console.log("========================================");
  console.log("Starting TokenVault deployment...");
  console.log("========================================\n");

  // Get the deployer account
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying contracts with account:", deployer.address);

  // Get account balance
  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("Account balance:", hre.ethers.formatEther(balance), "ETH\n");

  // Deploy TokenVault
  console.log("Deploying TokenVault...");
  const TokenVault = await hre.ethers.getContractFactory("TokenVault");
  const tokenVault = await TokenVault.deploy();

  await tokenVault.waitForDeployment();

  const vaultAddress = await tokenVault.getAddress();
  console.log(" TokenVault deployed to:", vaultAddress);

  // Verify deployment
  console.log("\n========================================");
  console.log("Verifying deployment...");
  console.log("========================================");
  
  const owner = await tokenVault.owner();
  const isPaused = await tokenVault.paused();
  
  console.log("Contract owner:", owner);
  console.log("Is paused:", isPaused);
  console.log("Deployment successful:", owner === deployer.address);

  // Save deployment info
  console.log("\n========================================");
  console.log("Deployment Summary");
  console.log("========================================");
  console.log("Network:", hre.network.name);
  console.log("TokenVault Address:", vaultAddress);
  console.log("Deployer Address:", deployer.address);
  console.log("Block Number:", await hre.ethers.provider.getBlockNumber());
  console.log("Timestamp:", new Date().toISOString());
  console.log("========================================\n");

  // Optional: Deploy a mock ERC20 token for testing
  if (hre.network.name === "localhost" || hre.network.name === "hardhat") {
    console.log("\n Deploying Mock ERC20 Token for testing...");
    const MockERC20 = await hre.ethers.getContractFactory("MockERC20");
    const mockToken = await MockERC20.deploy("Mock Token", "MTK", hre.ethers.parseEther("1000000"));
    await mockToken.waitForDeployment();
    const mockTokenAddress = await mockToken.getAddress();
    console.log(" Mock ERC20 Token deployed to:", mockTokenAddress);
    console.log("Initial supply: 1,000,000 MTK\n");

    return { vaultAddress, mockTokenAddress };
  }

  return { vaultAddress };
}

// Execute deployment
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Deployment failed:");
    console.error(error);
    process.exit(1);
  });

import { ethers } from 'ethers';
import dotenv from 'dotenv';
dotenv.config();

import { CONTRACT_ABI } from './contract.js';

let provider = null;
let contract = null;

function getProvider() {
  if (!provider) {
    const rpcUrl = process.env.RPC_URL || 'http://localhost:8545';
    provider = new ethers.JsonRpcProvider(rpcUrl);
  }
  return provider;
}

function getContract() {
  const contractAddress = process.env.CONTRACT_ADDRESS;
  
  if (!contractAddress) {
    console.warn('CONTRACT_ADDRESS not set in environment variables');
    return null;
  }

  if (!ethers.isAddress(contractAddress)) {
    console.error('Invalid CONTRACT_ADDRESS format');
    return null;
  }

  if (!contract) {
    const provider = getProvider();
    contract = new ethers.Contract(contractAddress, CONTRACT_ABI, provider);
  }

  return contract;
}

export { getProvider, getContract };

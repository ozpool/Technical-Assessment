'use client';

import React, { createContext, useState, useContext } from 'react';
import { ethers } from 'ethers';
import { vaultService } from '@/services/api';
import { CONTRACT_ABI as VAULT_ABI } from '../../../backend/src/config/contract';

interface VaultContextType {
  balance: any;
  totalDeposits: any;
  status: any;
  loading: boolean;
  error: string | null;
  fetchBalance: (userAddress: string, tokenAddress: string) => Promise<void>;
  fetchTotalDeposits: (tokenAddress: string) => Promise<void>;
  fetchStatus: () => Promise<void>;
  estimateDeposit: (tokenAddress: string, amount: string, from: string) => Promise<any>;
  estimateWithdraw: (tokenAddress: string, amount: string, from: string) => Promise<any>;
  deposit: (tokenAddress: string, amount: string) => Promise<any>;
  withdraw: (tokenAddress: string, amount: string) => Promise<any>;
}

const VaultContext = createContext<VaultContextType | undefined>(undefined);

export const useVault = () => {
  const context = useContext(VaultContext);
  if (!context) {
    throw new Error('useVault must be used within a VaultProvider');
  }
  return context;
};

export const VaultProvider = ({ children }: { children: React.ReactNode }) => {
  const [balance, setBalance] = useState<any>(null);
  const [totalDeposits, setTotalDeposits] = useState<any>(null);
  const [status, setStatus] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const VAULT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || '';

  const fetchBalance = async (userAddress: string, tokenAddress: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await vaultService.getBalance(userAddress, tokenAddress);
      if (result.data.success) {
        setBalance(result.data.data);
      } else {
        setError(result.data.error);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchTotalDeposits = async (tokenAddress: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await vaultService.getTotalDeposits(tokenAddress);
      if (result.data.success) {
        setTotalDeposits(result.data.data);
      } else {
        setError(result.data.error);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchStatus = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await vaultService.getStatus();
      if (result.success) {
        setStatus(result.data);
      } else {
        setError(result.error);
      }
    } catch (err: any) {
      setError(err.message);

    } finally {
      setLoading(false);
    }
  };

  const estimateDeposit = async (tokenAddress: string, amount: string, address: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await vaultService.estimateDeposit(tokenAddress, amount, address);
      console.log("estimateDeposit result:", result);
      if (result.success) {
        return result.data;
      } else {
        setError(result.error);
        return null;
      }
    } catch (err: any) {
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const estimateWithdraw = async (tokenAddress: string, amount: string, address: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await vaultService.estimateWithdraw(tokenAddress, amount, address);
      if (result.success) {
        return result.data;
      } else {
        setError(result.error);
        return null;
      }
    } catch (err: any) {
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  };

  /**
   * Execute deposit transaction
   */
  const deposit = async (tokenAddress: string, amount: string) => {
    setLoading(true);
    setError(null);
    try {
      if (!VAULT_ADDRESS) {
        throw new Error('Vault address not configured');
      }

      // Get signer from window.ethereum
      if (typeof window === 'undefined' || !(window as any).ethereum) {
        throw new Error('MetaMask is not installed');
      }

      const provider = new ethers.BrowserProvider((window as any).ethereum);
      const signer = await provider.getSigner();

      // Create contract instance
      const vaultContract = new ethers.Contract(VAULT_ADDRESS, VAULT_ABI, signer);

      // Parse amount to wei
      const amountInWei = ethers.parseEther(amount);

      // Execute deposit transaction
      const tx = await vaultContract.deposit(tokenAddress, amountInWei);
      console.log('Deposit transaction sent:', tx.hash);

      // Wait for confirmation
      const receipt = await tx.wait();
      console.log('Deposit confirmed in block:', receipt.blockNumber);

      return { hash: tx.hash, receipt };
    } catch (err: any) {
      console.error('Deposit failed:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  /**
   * Execute withdraw transaction
   */
  const withdraw = async (tokenAddress: string, amount: string) => {
    setLoading(true);
    setError(null);
    try {
      if (!VAULT_ADDRESS) {
        throw new Error('Vault address not configured');
      }

      // Get signer from window.ethereum
      if (typeof window === 'undefined' || !(window as any).ethereum) {
        throw new Error('MetaMask is not installed');
      }

      const provider = new ethers.BrowserProvider((window as any).ethereum);
      const signer = await provider.getSigner();

      // Create contract instance
      const vaultContract = new ethers.Contract(VAULT_ADDRESS, VAULT_ABI, signer);

      // Parse amount to wei
      const amountInWei = ethers.parseEther(amount);

      // Execute withdraw transaction
      const tx = await vaultContract.withdraw(tokenAddress, amountInWei);
      console.log('Withdraw transaction sent:', tx.hash);

      // Wait for confirmation
      const receipt = await tx.wait();
      console.log('Withdraw confirmed in block:', receipt.blockNumber);

      return { hash: tx.hash, receipt };
    } catch (err: any) {
      console.error('Withdraw failed:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const value = {
    balance,
    totalDeposits,
    status,
    loading,
    error,
    fetchBalance,
    fetchTotalDeposits,
    fetchStatus,
    estimateDeposit,
    estimateWithdraw,
    deposit,
    withdraw,
  };

  return (
    <VaultContext.Provider value={value}>
      {children}
    </VaultContext.Provider>
  );
};
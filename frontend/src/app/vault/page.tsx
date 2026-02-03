'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useWallet } from '@/context/WalletContext';
import { useVault } from '@/context/VaultContext';
import { ethers } from 'ethers';
import styles from './page.module.css';

// ERC20 ABI for token operations
const ERC20_ABI = [
  'function approve(address spender, uint256 amount) external returns (bool)',
  'function allowance(address owner, address spender) external view returns (uint256)',
  'function balanceOf(address account) external view returns (uint256)',
];

export default function VaultPage() {
  const router = useRouter();
  const { address, isConnected } = useWallet();
  const {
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
  } = useVault();

  const [tokenAddress, setTokenAddress] = useState('');
  const [amount, setAmount] = useState('');
  const [operation, setOperation] = useState<'deposit' | 'withdraw'>('deposit');
  const [txHash, setTxHash] = useState<string>('');
  const [txStatus, setTxStatus] = useState<
    'idle' | 'approving' | 'executing' | 'success' | 'error'
  >('idle');
  const [txError, setTxError] = useState<string>('');

  const VAULT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || '';

  const resetTxState = () => {
    setTxStatus('idle');
    setTxError('');
    setTxHash('');
  };

  useEffect(() => {
    if (!isConnected) {
      router.push('/');
      return;
    }
    fetchStatus();
  }, [isConnected, router]);

  const handleFetchBalance = async () => {
    if (!address || !tokenAddress) {
      alert('Please enter token address');
      return;
    }
    await fetchBalance(address, tokenAddress);
  };

  const handleFetchTotal = async () => {
    if (!tokenAddress) {
      alert('Please enter token address');
      return;
    }
    await fetchTotalDeposits(tokenAddress);
  };

  const handleEstimateGas = async () => {
    resetTxState();

    if (!tokenAddress || !amount || !address) {
      alert('Please enter token address, amount, and connect wallet');
      return;
    }

    const from = address;
    try {
      let result;
      if (operation === 'deposit') {
        result = await estimateDeposit(tokenAddress, amount, from);
      } else {
        result = await estimateWithdraw(tokenAddress, amount, from);
      }

      if (result) {
        alert(`Estimated gas: ${result.data.gasEstimate || 'N/A'}`);
      }
    } catch (error: any) {
      alert(`Failed to estimate gas: ${error.message}`);
    }
  };

  const handleApproval = async (
    tokenAddress: string,
    vaultAddress: string,
    amount: string
  ): Promise<boolean> => {
    if (typeof window === 'undefined' || !(window as any).ethereum) {
      throw new Error('MetaMask is not installed');
    }

    try {
      const provider = new ethers.BrowserProvider((window as any).ethereum);
      const signer = await provider.getSigner();
      const tokenContract = new ethers.Contract(tokenAddress, ERC20_ABI, signer);

      const amountInWei = ethers.parseEther(amount);

      const currentAllowance = await tokenContract.allowance(
        address,
        vaultAddress
      );

      if (currentAllowance >= amountInWei) {
        return true;
      }

      setTxStatus('approving');

      const approveTx = await tokenContract.approve(
        vaultAddress,
        amountInWei
      );

      await approveTx.wait();

      return true;
    } catch (error: any) {
      throw new Error(`Approval failed: ${error.message || 'Unknown error'}`);
    }
  };

  const handleDeposit = async () => {
    if (!address) return;

    try {
      if (!VAULT_ADDRESS) {
        throw new Error('Vault address not configured');
      }

      const approvalSuccess = await handleApproval(
        tokenAddress,
        VAULT_ADDRESS,
        amount
      );

      if (!approvalSuccess) {
        throw new Error('Token approval failed');
      }

      setTxStatus('executing');

      const result = await deposit(tokenAddress, amount);

      if (result?.hash) {
        setTxHash(result.hash);
        setTxStatus('success');

        await fetchBalance(address, tokenAddress);
        await fetchTotalDeposits(tokenAddress);

        setAmount('');

        alert(`Deposit successful!\nTransaction: ${result.hash}`);
      }
    } catch (error: any) {
      throw error;
    }
  };

  const handleWithdraw = async () => {
    if (!address) return;

    try {
      setTxStatus('executing');

      const amountInWei = ethers.parseEther(amount);
      const currentBalance = balance?.balance || '0';

      if (BigInt(currentBalance) < amountInWei) {
        throw new Error('Insufficient balance in vault');
      }

      const result = await withdraw(tokenAddress, amount);

      if (result?.hash) {
        setTxHash(result.hash);
        setTxStatus('success');

        await fetchBalance(address, tokenAddress);
        await fetchTotalDeposits(tokenAddress);

        setAmount('');

        alert(`Withdrawal successful!\nTransaction: ${result.hash}`);
      }
    } catch (error: any) {
      throw error;
    }
  };

  const handleExecuteTransaction = async () => {
    resetTxState();

    if (!tokenAddress || !amount) {
      alert('Please enter token address and amount');
      return;
    }

    if (!isConnected || !address) {
      alert('Please connect your wallet');
      return;
    }

    if (parseFloat(amount) <= 0) {
      alert('Amount must be greater than 0');
      return;
    }

    if (status?.paused) {
      alert('Vault is currently paused.');
      return;
    }

    try {
      if (operation === 'deposit') {
        await handleDeposit();
      } else {
        await handleWithdraw();
      }
    } catch (error: any) {
      setTxStatus('error');
      setTxError(error.message || 'Transaction failed');

      alert(`Transaction failed:\n${error.message || 'Unknown error'}`);
    }
  };

  if (!isConnected) {
    return null;
  }

  return (
    <main className={styles.main}>
      <div className={styles.container}>
        <h1 className={styles.title}>Vault Operations</h1>

        <div className={styles.infoSection}>
          <p className={styles.label}>Connected Address:</p>
          <p className={styles.value}>{address}</p>
        </div>

        {status && (
          <div className={styles.infoSection}>
            <p className={styles.label}>Contract Status:</p>
            <p className={`${styles.value} ${status.paused ? styles.error : ''}`}>
              {status.paused ? 'Paused' : 'Active'}
            </p>
          </div>
        )}

        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>Token Configuration</h2>
          <input
            className={styles.input}
            type="text"
            placeholder="Token Address (0x...)"
            value={tokenAddress}
            onChange={(e) => { 
              resetTxState();
              setTokenAddress(e.target.value);
            }}
          />
          <div className={styles.buttonRow}>
            <button
              className={styles.secondaryButton}
              onClick={handleFetchBalance}
              disabled={loading}
            >
              Get Balance
            </button>
            <button
              className={styles.secondaryButton}
              onClick={handleFetchTotal}
              disabled={loading}
            >
              Get Total
            </button>
          </div>
        </div>

        {balance && (
          <div className={styles.infoSection}>
            <p className={styles.label}>Your Balance:</p>
            <p className={styles.value}>
              {balance.balanceFormatted || balance.balance || '0'}
            </p>
          </div>
        )}

        {totalDeposits && (
          <div className={styles.infoSection}>
            <p className={styles.label}>Total Deposits:</p>
            <p className={styles.value}>
              {totalDeposits.totalFormatted || totalDeposits.total || '0'}
            </p>
          </div>
        )}

        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>Vault Operations</h2>
          <div className={styles.tabContainer}>
            <button
              className={`${styles.tab} ${
                operation === 'deposit' ? styles.tabActive : ''
              }`}
              onClick={() => {
                resetTxState();
                setOperation('deposit');
              }}
            >
              Deposit
            </button>

            <button
              className={`${styles.tab} ${
                operation === 'withdraw' ? styles.tabActive : ''
              }`}
              onClick={() => {
                resetTxState();
                setOperation('withdraw');
              }}
            >
              Withdraw
            </button>
          </div>

          <input
            className={styles.input}
            type="text"
            placeholder="Amount"
            value={amount}
            onChange={(e) => {
              resetTxState(); 
              setAmount(e.target.value);
            }}
          />

          <div className={styles.buttonRow}>
            <button
              className={styles.primaryButton}
              onClick={handleEstimateGas}
              disabled={loading}
            >
              Estimate Gas
            </button>

            <button
              className={styles.primaryButton}
              onClick={handleExecuteTransaction}
              disabled={loading || txStatus === 'approving' || txStatus === 'executing'}
            >
              {txStatus === 'approving' && 'Approving...'}
              {txStatus === 'executing' && 'Executing...'}
              {txStatus !== 'approving' && txStatus !== 'executing' && (
                operation === 'deposit' ? 'Deposit' : 'Withdraw'
              )}
            </button>
          </div>
        </div>

        {/* Transaction Status */}
        {txStatus !== 'idle' && (
          <div className={styles.infoSection}>
            <p className={styles.label}>Transaction Status:</p>
            <p className={`${styles.value} ${
              txStatus === 'success' ? styles.success : 
              txStatus === 'error' ? styles.error : ''
            }`}>
              {txStatus === 'approving' && 'Approving tokens...'}
              {txStatus === 'executing' && 'Executing transaction...'}
              {txStatus === 'success' && 'Transaction successful!'}
              {txStatus === 'error' && `${txError}`}
            </p>
          </div>
        )}

        {/* Transaction Hash */}
        {txHash && (
          <div className={styles.infoSection}>
            <p className={styles.label}>Transaction Hash:</p>
            <p className={styles.value}>
            <a
              href={`https://sepolia.etherscan.io/tx/${txHash}`}
              target="_blank"
                rel="noopener noreferrer"
                style={{ color: '#0070f3', textDecoration: 'underline' }}
            >
              {txHash.slice(0, 10)}...{txHash.slice(-8)}
            </a>
            </p>
          </div>
        )}

        {loading && (
          <div className={styles.loadingContainer}>
            <p>Loading...</p>
          </div>
        )}

        {error && (
          <div className={styles.errorContainer}>
            <p className={styles.errorText}>Error: {error}</p>
          </div>
        )}
      </div>
    </main>
  );
}

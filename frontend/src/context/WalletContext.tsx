'use client';

import React, {
  createContext,
  useState,
  useContext,
  useEffect,
} from 'react';
import { BrowserProvider } from 'ethers';

interface WalletContextType {
  address: string | null;
  isConnected: boolean;
  isConnecting: boolean;
  provider: BrowserProvider | null;
  connectWallet: () => Promise<void>;
  disconnectWallet: () => void;
}

const WalletContext = createContext<WalletContextType | undefined>(undefined);

export const useWallet = () => {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error('useWallet must be used within WalletProvider');
  }
  return context;
};

export const WalletProvider = ({ children }: { children: React.ReactNode }) => {
  const [address, setAddress] = useState<string | null>(null);
  const [provider, setProvider] = useState<BrowserProvider | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);

  // Initialize provider + auto reconnect
  useEffect(() => {
    if (!(window as any).ethereum) return;

    const ethProvider = new BrowserProvider((window as any).ethereum);
    setProvider(ethProvider);

    // Auto connect if already authorized
    (window as any).ethereum
      .request({ method: 'eth_accounts' })
      .then((accounts: string[]) => {
        if (accounts.length > 0) {
          setAddress(accounts[0]);
          setIsConnected(true);
        }
      });

    // Account change listener
    (window as any).ethereum.on('accountsChanged', (accounts: string[]) => {
      if (accounts.length === 0) {
        disconnectWallet();
      } else {
        setAddress(accounts[0]);
        setIsConnected(true);
      }
    });

    // Wallet disconnect
    (window as any).ethereum.on('disconnect', () => {
      disconnectWallet();
    });

    return () => {
      (window as any).ethereum.removeAllListeners();
    };
  }, []);

  const connectWallet = async () => {
    if (!(window as any).ethereum) {
      throw new Error('MetaMask not installed');
    }

    setIsConnecting(true);
    try {
      const accounts = await (window as any).ethereum.request({
        method: 'eth_requestAccounts',
      });

      setAddress(accounts[0]);
      setIsConnected(true);
    } finally {
      setIsConnecting(false);
    }
  };

  const disconnectWallet = () => {
    setAddress(null);
    setIsConnected(false);

  };

  return (
    <WalletContext.Provider
      value={{
        address,
        provider,
        isConnected,
        isConnecting,
        connectWallet,
        disconnectWallet,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
};
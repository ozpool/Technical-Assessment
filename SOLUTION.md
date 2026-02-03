# Solution Documentation

## Approach

- Implemented a complete **TokenVault system** with smart contract, backend API, and Next.js frontend
- Focused on **security**, **gas optimization**, and **user experience**
- Used **industry-standard patterns** (OpenZeppelin, ethers.js v6, React hooks)
---

## Task 1: Smart Contract

### Implementation
- **Contract**: `TokenVault.sol`
- **Core Features**:
  - Multi-token deposit/withdraw functionality
  - Pausable mechanism for emergency stops
  - Owner-only sweep function for stuck tokens
  - Fee-on-transfer token support (balance check mechanism)

### Security Measures
- **ReentrancyGuard**: Prevents reentrancy attacks
- **Pausable**: Owner can pause in emergencies
- **SafeERC20**: Handles non-standard ERC20 tokens
- **CEI Pattern**: Checks-Effects-Interactions followed
- **Custom Errors**: Gas-efficient error handling
- **Allowance Check**: Validates approval before transfer

### Additional Features
- `balanceOf(user, token)`: Query user balance
- `getTotalDeposits(token)`: Query total deposits per token
- `sweepOutToken()`: Owner can extract accidentally sent tokens (protects user deposits)

---

## Task 2: Backend API Configuration

### Configuration
- **Environment Variables**:
  - `VAULT_CONTRACT_ADDRESS`: Deployed vault address
  - `RPC_URL`: Blockchain RPC endpoint
  - `NETWORK`: Target network (localhost/sepolia/mainnet)

### Key Services
- **VaultService**: Contract interaction layer
  - `getBalance()`: Fetch user vault balance
  - `getTotalDeposits()`: Get total deposits for token
  - `getStatus()`: Check if vault is paused
  - `estimateDeposit()`: Returns typical gas estimate (~100k gas)
  - `estimateWithdraw()`: Returns typical gas estimate (~90k gas)

---

## Task 3: Next.js Frontend

### Architecture
- **Context-based state management**:
  - `WalletContext`: Handles MetaMask connection, provider, signer
  - `VaultContext`: Manages contract interactions and state

### Key Features
- **Wallet Connection**:
  - Auto-reconnect on page reload (uses `eth_accounts`)
  - Event listeners for account/chain changes

- **Transaction Flow**:
  1. Token approval (if needed)
  2. Transaction execution
  3. Real-time status updates
  4. Balance refresh after success

### UI/UX Decisions
- **Transaction States**: `idle → approving → executing → success/error`
- **Loading Indicators**: Show progress for each step
- **Error Handling**: User-friendly error messages
- **Transaction Links**: Etherscan links for transparency
- **Form Validation**: Checks balance, approval, pause status

---

## Design Decisions

### Smart Contract
- **Multi-token support**: Single vault for all ERC20 tokens
- **Fee-on-transfer handling**: Balance check before/after transfer
- **Owner sweep function**: Can only extract excess tokens (user deposits protected)
- **Event naming**: `Deposit` and `Withdrawn` to match required ABI

### Backend
- **Read-only operations**: Balance queries, status checks
- **Typical gas estimates**: Returns average values (~100k deposit, ~90k withdraw)
- **Error decoding**: Translates custom error selectors to readable messages

### Frontend
- **Direct contract interaction**: Deposit/withdraw called from frontend
- **Approval automation**: Checks allowance before deposit
- **Context separation**: Wallet vs Vault concerns separated

---

## Integration

```
┌─────────────────┐
│   Next.js UI    │
└────────┬────────┘
         │
         ├──────────────────┐
         │                  │
         ▼                  ▼
┌─────────────────┐  ┌─────────────────┐
│  Backend API    │  │  Smart Contract │
│  (Read-only)    │  │  (via ethers.js)│
└─────────────────┘  └─────────────────┘
         │                  │
         └──────────┬───────┘
                    ▼
            Blockchain (RPC)
```

**Flow**:
1. **Frontend → Backend**: Fetch balances, status (read operations)
2. **Frontend → Contract**: Execute deposits/withdrawals (write operations)
3. **Backend → Contract**: Query-only operations via RPC

---

## Assumptions

- Users have MetaMask installed
- ERC20 tokens follow standard interface
- Sufficient ETH for gas fees
- RPC endpoint is reliable and accessible

---

## Setup Instructions

### Prerequisites
```bash
node -v  # v18+
npm -v   # v8+
# MetaMask browser extension installed
```

### Smart Contract
```bash
# Install dependencies
npm install

# Compile contracts
npx hardhat compile

# Run tests
npx hardhat test

# Deploy to local network
npx hardhat node  # Terminal 1
npx hardhat run scripts/deploy.js --network localhost  # Terminal 2

# Deploy to testnet
npx hardhat run scripts/deploy.js --network sepolia

```

### Backend API Configuration
```bash
cd backend
npm install

# Configure .env
cat > .env << EOL
VAULT_CONTRACT_ADDRESS=<deployed_vault_address>
RPC_URL=http://localhost:8545
NETWORK=localhost
PORT=4000
EOL

# Start backend
npm start
```

**Environment Variables**:
- `VAULT_CONTRACT_ADDRESS`: From deployment output
- `RPC_URL`: Blockchain RPC endpoint
- `NETWORK`: Network name (localhost/sepolia/mainnet)

### Next.js Frontend
```bash
cd frontend
npm install

# Configure .env.local
cat > .env.local << EOL
NEXT_PUBLIC_VAULT_ADDRESS=<deployed_vault_address>
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000
EOL

# Start frontend
npm run dev

# Access at http://localhost:3000
```

**Required Variables**:
- `NEXT_PUBLIC_VAULT_ADDRESS`: Deployed contract address
- `NEXT_PUBLIC_API_BASE_URL`: Backend API endpoint

---

## Additional Notes

### Gas Estimation Strategy
**Backend approach (current)**:
- Returns typical gas values (~100k deposit, ~90k withdraw)

### Testing Coverage
- Deployment tests
- Deposit functionality (single/multiple users/tokens)
- Withdrawal functionality
- Pause/unpause mechanism
- Access control
- Error handling
- View functions
- Sweep functionality

### Deployed Contract Address

- TokenVault deployed to: [0xE2602C045a04fb2E8963c6066B96ecE67F1678de](https://sepolia.etherscan.io/address/0xE2602C045a04fb2E8963c6066B96ecE67F1678de)
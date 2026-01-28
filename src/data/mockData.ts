import type { User, UserGroup, Vault, Policy, Transfer, AssetType, ExternalAddress } from '@/types'

// Demo Users (all equal permissions per assignment)
export const users: User[] = [
  { id: 'user-1', name: 'Omer Eldan', email: 'omer@utila.io' },
  { id: 'user-2', name: 'Elena Bernat', email: 'elena@utila.io' },
  { id: 'user-3', name: 'Ishai Shoham', email: 'ishai@utila.io' },
  { id: 'user-4', name: 'Nov Pshygoda', email: 'nov@utila.io' },
]

// User Groups for approval workflows
export const userGroups: UserGroup[] = [
  { 
    id: 'group-finance', 
    name: 'Finance Team', 
    memberIds: ['user-1', 'user-2'] 
  },
  { 
    id: 'group-all', 
    name: 'All Members', 
    memberIds: ['user-1', 'user-2', 'user-3', 'user-4'] 
  },
]

// Vaults (each has its own policies and source wallets)
export const vaults: Vault[] = [
  { 
    id: 'vault-treasury', 
    name: 'Treasury', 
    description: 'Main treasury vault for large holdings',
    wallets: [
      { id: 'w-treasury-1', label: 'Wallet 1', address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh' },
      { id: 'w-treasury-2', label: 'Wallet 2', address: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e' },
      { id: 'w-treasury-3', label: 'Wallet 3', address: '0x8894E0a0c962CB723c1976a4421c95949bE2D4E3' },
    ]
  },
  { 
    id: 'vault-operations', 
    name: 'Operations', 
    description: 'Day-to-day operational funds',
    wallets: [
      { id: 'w-ops-1', label: 'Wallet 1', address: '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed' },
      { id: 'w-ops-2', label: 'Wallet 2', address: '0xBc4781Ae6712F9E234d2a9bF2fAEf45dF819E21' },
    ]
  },
  { 
    id: 'vault-cold', 
    name: 'Cold Storage', 
    description: 'Long-term cold storage vault',
    wallets: [
      { id: 'w-cold-1', label: 'Wallet 1', address: 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq' },
      { id: 'w-cold-2', label: 'Wallet 2', address: '0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984' },
      { id: 'w-cold-3', label: 'Wallet 3', address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48' },
    ]
  },
]

// Internal wallet IDs (for destination checks)
export const internalWalletIds = vaults.map(v => v.id)

// External address whitelist (global, shared across all vaults)
export const initialExternalAddresses: ExternalAddress[] = [
  { 
    id: 'ext-1', 
    address: '0x742d35Cc6634C0532925a3b844Bc9e7595f8F8A3', 
    label: 'Coinbase Hot Wallet',
    network: 'ETH',
    createdAt: new Date('2024-01-10')
  },
  { 
    id: 'ext-2', 
    address: '0xBc4781Ae6712F9E234d2a9bF2fAEf45dF819E21', 
    label: 'Partner Exchange',
    network: 'ETH',
    createdAt: new Date('2024-01-12')
  },
  { 
    id: 'ext-3', 
    address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh', 
    label: 'Kraken BTC Deposit',
    network: 'BTC',
    createdAt: new Date('2024-01-15')
  },
  { 
    id: 'ext-4', 
    address: '0x8894E0a0c962CB723c1976a4421c95949bE2D4E3', 
    label: 'Vendor Payment Address',
    network: 'USDC',
    createdAt: new Date('2024-02-01')
  },
  { 
    id: 'ext-5', 
    address: '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed', 
    label: 'Binance Withdrawal',
    network: 'ETH',
    createdAt: new Date('2024-02-05')
  },
]

// Sample Policies with Rules
// Priority order per assignment:
// 1. Block Ishai (specific deny - highest priority)
// 2. Internal transfers auto-approved
// 3. Large BTC external requires Finance approval
// 4. Default: any transfer requires 2 org approvals
export const initialPolicies: Policy[] = [
  {
    id: 'policy-treasury-1',
    vaultId: 'vault-treasury',
    name: 'Standard Governance',
    description: 'Default governance rules for Treasury vault',
    isActive: true,
    createdBy: 'user-1',
    createdAt: new Date('2024-01-15'),
    updatedAt: new Date('2024-01-15'),
    rules: [
      {
        id: 'rule-1',
        name: 'Block Ishai Shoham',
        priority: 1,
        isActive: true,
        conditions: [
          { id: 'cond-1', parameter: 'initiator', operator: 'equals', value: 'user-3' }
        ],
        action: 'deny'
      },
      {
        id: 'rule-2',
        name: 'Internal transfers auto-allowed',
        priority: 2,
        isActive: true,
        conditions: [
          { id: 'cond-2', parameter: 'destination', operator: 'equals', value: 'any-internal' }
        ],
        action: 'allow'
      },
      {
        id: 'rule-3',
        name: 'Large BTC external requires Finance approval',
        priority: 3,
        isActive: true,
        conditions: [
          { id: 'cond-3a', parameter: 'asset', operator: 'equals', value: 'BTC' },
          { id: 'cond-3b', parameter: 'amount', operator: 'greaterThan', value: 1000000 },
          { id: 'cond-3c', parameter: 'destination', operator: 'equals', value: 'any-external' }
        ],
        action: 'escalate',
        approverGroupId: 'group-finance',
        approvalThreshold: 2
      },
      {
        id: 'rule-4',
        name: 'Default: require 2 org approvals',
        priority: 4,
        isActive: true,
        conditions: [
          { id: 'cond-4', parameter: 'amount', operator: 'greaterThan', value: 0 }
        ],
        action: 'escalate',
        approverGroupId: 'group-all',
        approvalThreshold: 2
      }
    ]
  },
  {
    id: 'policy-operations-1',
    vaultId: 'vault-operations',
    name: 'Operations Policy',
    description: 'Restricted rules - external transfers not explicitly allowed will be denied',
    isActive: true,
    createdBy: 'user-2',
    createdAt: new Date('2024-02-01'),
    updatedAt: new Date('2024-02-01'),
    rules: [
      {
        id: 'rule-ops-1',
        name: 'Block Ishai Shoham',
        priority: 1,
        isActive: true,
        conditions: [
          { id: 'cond-ops-1', parameter: 'initiator', operator: 'equals', value: 'user-3' }
        ],
        action: 'deny'
      },
      {
        id: 'rule-ops-2',
        name: 'Internal transfers auto-allowed',
        priority: 2,
        isActive: true,
        conditions: [
          { id: 'cond-ops-2', parameter: 'destination', operator: 'equals', value: 'any-internal' }
        ],
        action: 'allow'
      }
    ]
  }
]

// Transfers - start empty for fresh demo
export const initialTransfers: Transfer[] = []

// Asset display info
export const assetInfo: Record<AssetType, { symbol: string; name: string; icon: string }> = {
  BTC: { symbol: 'BTC', name: 'Bitcoin', icon: '₿' },
  ETH: { symbol: 'ETH', name: 'Ethereum', icon: 'Ξ' },
  USDC: { symbol: 'USDC', name: 'USD Coin', icon: '$' }
}

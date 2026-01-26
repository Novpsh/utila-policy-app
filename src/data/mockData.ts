import type { User, UserGroup, Vault, Policy, Transfer, AssetType } from '@/types'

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

// Vaults (each has its own policies)
export const vaults: Vault[] = [
  { 
    id: 'vault-treasury', 
    name: 'Treasury', 
    description: 'Main treasury vault for large holdings',
    balance: { BTC: 150, ETH: 2500, USDC: 10000000 }
  },
  { 
    id: 'vault-operations', 
    name: 'Operations', 
    description: 'Day-to-day operational funds',
    balance: { BTC: 10, ETH: 200, USDC: 500000 }
  },
  { 
    id: 'vault-cold', 
    name: 'Cold Storage', 
    description: 'Long-term cold storage vault',
    balance: { BTC: 500, ETH: 5000, USDC: 25000000 }
  },
]

// Internal wallet IDs (for destination checks)
export const internalWalletIds = vaults.map(v => v.id)

// Sample Policies with Rules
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
        name: 'Internal transfers auto-allowed',
        priority: 1,
        isActive: true,
        conditions: [
          { id: 'cond-1', parameter: 'destinationType', operator: 'equals', value: 'internal' }
        ],
        action: 'allow'
      },
      {
        id: 'rule-2',
        name: 'Large BTC requires Finance approval',
        priority: 2,
        isActive: true,
        conditions: [
          { id: 'cond-2a', parameter: 'asset', operator: 'equals', value: 'BTC' },
          { id: 'cond-2b', parameter: 'amount', operator: 'greaterThan', value: 1000000 },
          { id: 'cond-2c', parameter: 'destinationType', operator: 'equals', value: 'external' }
        ],
        action: 'escalate',
        approverGroupId: 'group-finance',
        approvalThreshold: 2
      },
      {
        id: 'rule-3',
        name: 'Block Ishai Shoham',
        priority: 3,
        isActive: true,
        conditions: [
          { id: 'cond-3', parameter: 'initiator', operator: 'equals', value: 'user-3' }
        ],
        action: 'deny'
      },
      {
        id: 'rule-4',
        name: 'Default org approval',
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
    description: 'Simplified rules for operations vault',
    isActive: true,
    createdBy: 'user-2',
    createdAt: new Date('2024-02-01'),
    updatedAt: new Date('2024-02-01'),
    rules: [
      {
        id: 'rule-ops-1',
        name: 'Small transfers auto-allowed',
        priority: 1,
        isActive: true,
        conditions: [
          { id: 'cond-ops-1', parameter: 'amount', operator: 'lessThanOrEqual', value: 10000 }
        ],
        action: 'allow'
      },
      {
        id: 'rule-ops-2',
        name: 'Larger transfers need approval',
        priority: 2,
        isActive: true,
        conditions: [
          { id: 'cond-ops-2', parameter: 'amount', operator: 'greaterThan', value: 10000 }
        ],
        action: 'escalate',
        approverIds: ['user-1', 'user-2'],
        approvalThreshold: 1
      }
    ]
  }
]

// Sample pending transfers for approval queue demo
export const initialTransfers: Transfer[] = [
  {
    id: 'transfer-1',
    initiatorId: 'user-4',
    sourceVaultId: 'vault-treasury',
    destinationAddress: '0x1234...abcd',
    destinationType: 'external',
    amount: 2500000,
    asset: 'BTC',
    status: 'pending_approval',
    matchedRuleId: 'rule-2',
    requiredApprovals: 2,
    approvals: [
      { userId: 'user-1', decision: 'approved', timestamp: new Date('2024-01-20T10:30:00') }
    ],
    createdAt: new Date('2024-01-20T10:00:00'),
    updatedAt: new Date('2024-01-20T10:30:00')
  },
  {
    id: 'transfer-2',
    initiatorId: 'user-2',
    sourceVaultId: 'vault-treasury',
    destinationVaultId: 'vault-operations',
    destinationType: 'internal',
    amount: 50000,
    asset: 'USDC',
    status: 'allowed',
    matchedRuleId: 'rule-1',
    approvals: [],
    createdAt: new Date('2024-01-19T14:00:00'),
    updatedAt: new Date('2024-01-19T14:00:00')
  }
]

// Asset display info
export const assetInfo: Record<AssetType, { symbol: string; name: string; icon: string }> = {
  BTC: { symbol: 'BTC', name: 'Bitcoin', icon: '₿' },
  ETH: { symbol: 'ETH', name: 'Ethereum', icon: 'Ξ' },
  USDC: { symbol: 'USDC', name: 'USD Coin', icon: '$' }
}

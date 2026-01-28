// Core domain types for the Transaction Policy System

export type ActionType = 'allow' | 'deny' | 'escalate'

export type ConditionParameter = 
  | 'initiator' 
  | 'sourceWallet' 
  | 'destination' 
  | 'destinationType'
  | 'amount' 
  | 'asset'

export type ConditionOperator = 
  | 'equals' 
  | 'notEquals' 
  | 'greaterThan' 
  | 'lessThan' 
  | 'greaterThanOrEqual'
  | 'lessThanOrEqual'
  | 'in' 
  | 'notIn'

export type DestinationType = 'internal' | 'external'

export type AssetType = 'BTC' | 'ETH' | 'USDC'

// Wallet represents a generic address within a vault (not asset-specific)
export interface Wallet {
  id: string
  label: string        // Human-readable name: "Wallet 1", "Wallet 2"
  address: string      // Blockchain address
}

export interface User {
  id: string
  name: string
  email: string
  avatar?: string
}

export interface UserGroup {
  id: string
  name: string
  memberIds: string[]
}

export interface Vault {
  id: string
  name: string
  description?: string
  wallets: Wallet[]    // Source wallets within this vault
}

// External address whitelist entry (global, shared across all vaults)
export interface ExternalAddress {
  id: string
  address: string      // The actual crypto address
  label: string        // Friendly name (e.g., "Coinbase Hot Wallet")
  network?: AssetType  // Optional: which network/asset this is for
  createdAt: Date
}

export interface Condition {
  id: string
  parameter: ConditionParameter
  operator: ConditionOperator
  value: string | number | string[]
}

export interface Rule {
  id: string
  name: string
  priority: number
  conditions: Condition[]
  action: ActionType
  approverIds?: string[]
  approverGroupId?: string
  approvalThreshold?: number
  isActive: boolean
}

export interface Policy {
  id: string
  vaultId: string
  name: string
  description?: string
  rules: Rule[]
  isActive: boolean
  createdBy: string
  createdAt: Date
  updatedAt: Date
}

export type TransferStatus = 
  | 'pending_evaluation'
  | 'allowed' 
  | 'denied' 
  | 'pending_approval'
  | 'approved'
  | 'rejected'

export interface TransferApproval {
  userId: string
  decision: 'approved' | 'rejected'
  timestamp: Date
}

export interface Transfer {
  id: string
  initiatorId: string
  sourceVaultId: string
  sourceWalletId: string   // Specific wallet within the vault
  destinationVaultId?: string
  destinationAddress?: string
  destinationType: DestinationType
  amount: number
  asset: AssetType
  status: TransferStatus
  matchedRuleId?: string
  requiredApprovals?: number
  approvals: TransferApproval[]
  createdAt: Date
  evaluatedAt?: Date      // When policy engine made decision
  completedAt?: Date      // When final status reached (approved/rejected/denied)
  updatedAt: Date
}

// Evaluation result from the policy engine
export interface EvaluationResult {
  action: ActionType
  matchedRule: Rule | null
  message: string
}

// Policy change request types
export type PolicyChangeType = 'add_rule' | 'edit_rule' | 'delete_rule' | 'reorder_rules'

export interface PolicyChangeApproval {
  userId: string
  decision: 'approved' | 'rejected'
  timestamp: Date
}

export interface PolicyChangeRequest {
  id: string
  type: PolicyChangeType
  policyId: string
  proposerId: string
  createdAt: Date
  resolvedAt?: Date       // When request was approved/rejected
  status: 'pending' | 'approved' | 'rejected'
  approvals: PolicyChangeApproval[]
  requiredApprovals: number
  // For add/edit: the new rule data
  newRule?: Rule
  // For edit: the original rule before changes
  originalRule?: Rule
  // For delete: the rule being deleted
  ruleToDelete?: Rule
  // For reorder: the new order
  newOrder?: { ruleId: string; priority: number }[]
  originalOrder?: { ruleId: string; priority: number }[]
  // Description of the change
  description: string
}

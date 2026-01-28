import type { Policy, Rule, Condition, Transfer, EvaluationResult, ExternalAddress } from '@/types'
import { vaults as internalWallets, userGroups } from '@/data/mockData'

/**
 * Policy Engine: Evaluates transfers against policy rules
 * Uses first-match-wins strategy with priority ordering
 */

// Check if a single condition matches the transfer
// externalAddresses is passed to resolve external address IDs
function evaluateCondition(
  condition: Condition, 
  transfer: Partial<Transfer>,
  externalAddresses: ExternalAddress[] = []
): boolean {
  const { parameter, operator, value } = condition
  
  // "Any" value always matches - skip this condition check
  if (value === 'any') return true
  
  let transferValue: string | number | undefined
  
  switch (parameter) {
    case 'initiator': {
      // Check if condition value is a user group ID
      const group = userGroups.find(g => g.id === value)
      if (group) {
        // Match if initiator is a member of the group
        return group.memberIds.includes(transfer.initiatorId as string)
      }
      transferValue = transfer.initiatorId
      break
    }
    case 'sourceWallet':
      // Match on specific wallet ID within the vault
      // 'any' means any wallet in the vault (already handled above)
      // Array of wallet IDs for multi-select
      // Single wallet ID for specific wallet
      transferValue = transfer.sourceWalletId
      break
    case 'destination': {
      // Handle hierarchical destination values:
      // - 'any' = matches any destination
      // - 'any-internal' = matches any internal wallet
      // - 'any-external' = matches any external address
      // - specific vault ID = matches that vault
      // - specific external address ID = matches that address
      // - array of IDs = matches if destination is in the array
      
      // Handle "any" - always matches
      if (value === 'any') return true
      
      // Handle "any-internal" - matches if destination is internal
      if (value === 'any-internal') {
        return transfer.destinationType === 'internal' || 
               internalWallets.some(v => v.id === transfer.destinationVaultId)
      }
      
      // Handle "any-external" - matches if destination is external
      if (value === 'any-external') {
        return transfer.destinationType === 'external' ||
               (!transfer.destinationVaultId && !!transfer.destinationAddress)
      }
      
      // Handle array of specific addresses (multi-select)
      if (Array.isArray(value)) {
        const destId = transfer.destinationVaultId || transfer.destinationAddress
        // Check if destination matches any in the array
        if (value.includes(destId as string)) {
          return operator === 'in'
        }
        // Also check if transfer's address matches any external address in the array
        for (const id of value) {
          const extAddr = externalAddresses.find(a => a.id === id)
          if (extAddr && transfer.destinationAddress === extAddr.address) {
            return operator === 'in'
          }
        }
        return operator === 'notIn'
      }
      
      // Handle specific vault or external address ID
      const isConditionInternalWallet = internalWallets.some(v => v.id === value)
      const conditionExternalAddr = externalAddresses.find(a => a.id === value)
      
      if (isConditionInternalWallet) {
        transferValue = transfer.destinationVaultId
      } else if (conditionExternalAddr) {
        // Match against actual address
        if (transfer.destinationAddress === conditionExternalAddr.address) {
          return operator === 'equals'
        }
        transferValue = transfer.destinationVaultId || transfer.destinationAddress
      } else {
        transferValue = transfer.destinationVaultId || transfer.destinationAddress
      }
      break
    }
    case 'destinationType':
      transferValue = transfer.destinationType
      break
    case 'amount':
      transferValue = transfer.amount
      break
    case 'asset':
      transferValue = transfer.asset
      break
    default:
      return false
  }
  
  if (transferValue === undefined) return false
  
  switch (operator) {
    case 'equals':
      return transferValue === value
    case 'notEquals':
      return transferValue !== value
    case 'greaterThan':
      return typeof transferValue === 'number' && typeof value === 'number' && transferValue > value
    case 'lessThan':
      return typeof transferValue === 'number' && typeof value === 'number' && transferValue < value
    case 'greaterThanOrEqual':
      return typeof transferValue === 'number' && typeof value === 'number' && transferValue >= value
    case 'lessThanOrEqual':
      return typeof transferValue === 'number' && typeof value === 'number' && transferValue <= value
    case 'in':
      return Array.isArray(value) && value.includes(transferValue as string)
    case 'notIn':
      return Array.isArray(value) && !value.includes(transferValue as string)
    default:
      return false
  }
}

// Check if all conditions in a rule match (AND logic)
function evaluateRule(
  rule: Rule, 
  transfer: Partial<Transfer>,
  externalAddresses: ExternalAddress[] = []
): boolean {
  if (!rule.isActive) return false
  if (rule.conditions.length === 0) return true // No conditions = always matches
  
  return rule.conditions.every(condition => evaluateCondition(condition, transfer, externalAddresses))
}

/**
 * Evaluate a transfer against a policy's rules
 * Returns the first matching rule's action (first-match-wins)
 * Returns 'deny' if no rule matches (default deny)
 * @param externalAddresses - Optional list of whitelisted external addresses for destination matching
 */
export function evaluateTransfer(
  transfer: Partial<Transfer>,
  policy: Policy | null,
  externalAddresses: ExternalAddress[] = []
): EvaluationResult {
  // No policy = deny all
  if (!policy || !policy.isActive) {
    return {
      action: 'deny',
      matchedRule: null,
      message: 'No active policy exists. All transfers are denied by default.'
    }
  }
  
  // Sort rules by priority (lower number = higher priority)
  const sortedRules = [...policy.rules]
    .filter(r => r.isActive)
    .sort((a, b) => a.priority - b.priority)
  
  // Evaluate each rule in priority order
  for (const rule of sortedRules) {
    if (evaluateRule(rule, transfer, externalAddresses)) {
      return {
        action: rule.action,
        matchedRule: rule,
        message: `Matched rule: "${rule.name}"`
      }
    }
  }
  
  // No rule matched = default deny
  return {
    action: 'deny',
    matchedRule: null,
    message: 'No rule matched this transfer. Default action: DENY'
  }
}

// Format a condition for display
export function formatCondition(condition: Condition): string {
  const parameterLabels: Record<string, string> = {
    initiator: 'Initiator',
    sourceWallet: 'Source Wallet',
    destination: 'Destination',
    destinationType: 'Destination Type',
    amount: 'Amount (USD)',
    asset: 'Asset'
  }
  
  const operatorLabels: Record<string, string> = {
    equals: 'is',
    notEquals: 'is not',
    greaterThan: '>',
    lessThan: '<',
    greaterThanOrEqual: '≥',
    lessThanOrEqual: '≤',
    in: 'is in',
    notIn: 'is not in'
  }
  
  // Special display values for destination
  const destinationLabels: Record<string, string> = {
    'any': 'Any Destination',
    'any-internal': 'Any Internal Wallet',
    'any-external': 'Any External Address'
  }
  
  const param = parameterLabels[condition.parameter] || condition.parameter
  const op = operatorLabels[condition.operator] || condition.operator
  
  let val: string
  if (condition.parameter === 'destination' && typeof condition.value === 'string' && destinationLabels[condition.value]) {
    val = destinationLabels[condition.value]
  } else if (condition.parameter === 'initiator' && typeof condition.value === 'string') {
    // Check if it's a user group
    const group = userGroups.find(g => g.id === condition.value)
    val = group ? `👥 ${group.name}` : String(condition.value)
  } else if (Array.isArray(condition.value)) {
    val = `[${condition.value.length} addresses]`
  } else {
    val = String(condition.value)
  }
  
  return `${param} ${op} ${val}`
}

// Format amount as currency
export function formatAmount(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0
  }).format(amount)
}

import type { Policy, Rule, Condition, Transfer, EvaluationResult } from '@/types'

/**
 * Policy Engine: Evaluates transfers against policy rules
 * Uses first-match-wins strategy with priority ordering
 */

// Check if a single condition matches the transfer
function evaluateCondition(condition: Condition, transfer: Partial<Transfer>): boolean {
  const { parameter, operator, value } = condition
  
  // "Any" value always matches - skip this condition check
  if (value === 'any') return true
  
  let transferValue: string | number | undefined
  
  switch (parameter) {
    case 'initiator':
      transferValue = transfer.initiatorId
      break
    case 'sourceWallet':
      transferValue = transfer.sourceVaultId
      break
    case 'destination':
      transferValue = transfer.destinationVaultId || transfer.destinationAddress
      break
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
function evaluateRule(rule: Rule, transfer: Partial<Transfer>): boolean {
  if (!rule.isActive) return false
  if (rule.conditions.length === 0) return true // No conditions = always matches
  
  return rule.conditions.every(condition => evaluateCondition(condition, transfer))
}

/**
 * Evaluate a transfer against a policy's rules
 * Returns the first matching rule's action (first-match-wins)
 * Returns 'deny' if no rule matches (default deny)
 */
export function evaluateTransfer(
  transfer: Partial<Transfer>,
  policy: Policy | null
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
    if (evaluateRule(rule, transfer)) {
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
  
  const param = parameterLabels[condition.parameter] || condition.parameter
  const op = operatorLabels[condition.operator] || condition.operator
  const val = Array.isArray(condition.value) 
    ? condition.value.join(', ')
    : condition.value
  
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

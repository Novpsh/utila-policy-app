import { useState } from 'react'
import { useApp } from '@/context/AppContext'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { X, Plus, Check, AlertTriangle, ArrowRight } from 'lucide-react'
import type { Rule, Condition, ActionType, ConditionParameter, ConditionOperator, AssetType } from '@/types'
import { users, userGroups, vaults } from '@/data/mockData'
import { Badge } from '@/components/ui/badge'

interface RuleEditorProps {
  policyId: string
  rule: Rule | null
  onClose: () => void
}

const parameterOptions: { value: ConditionParameter; label: string }[] = [
  { value: 'initiator', label: 'Initiator' },
  { value: 'sourceWallet', label: 'Source Wallet' },
  { value: 'destination', label: 'Destination' },
  { value: 'amount', label: 'Amount (USD)' },
  { value: 'asset', label: 'Asset' },
]

const getOperatorsForParameter = (param: ConditionParameter): { value: ConditionOperator; label: string }[] => {
  if (param === 'amount') {
    return [
      { value: 'greaterThan', label: 'greater than' },
      { value: 'lessThan', label: 'less than' },
      { value: 'greaterThanOrEqual', label: 'at least' },
      { value: 'lessThanOrEqual', label: 'at most' },
      { value: 'equals', label: 'equals' },
    ]
  }
  return [
    { value: 'equals', label: 'is' },
    { value: 'notEquals', label: 'is not' },
    { value: 'in', label: 'is in' },
    { value: 'notIn', label: 'is not in' },
  ]
}

export function RuleEditor({ policyId, rule, onClose }: RuleEditorProps) {
  const { requestPolicyChange, currentUser, currentVault, externalAddresses } = useApp()
  
  const [name, setName] = useState(rule?.name || '')
  const [conditions, setConditions] = useState<Condition[]>(rule?.conditions || [{ id: 'temp-1', parameter: 'initiator', operator: 'equals', value: '' }])
  const [action, setAction] = useState<ActionType>(rule?.action || 'allow')
  const [approverIds] = useState<string[]>(rule?.approverIds || [])
  const [approverGroupId, setApproverGroupId] = useState<string>(rule?.approverGroupId || '')
  const [approvalThreshold, setApprovalThreshold] = useState(rule?.approvalThreshold || 2)
  const [showConfirmDialog, setShowConfirmDialog] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [openMultiSelect, setOpenMultiSelect] = useState<number | null>(null)

  const addCondition = () => {
    setConditions([...conditions, {
      id: `temp-${Date.now()}`,
      parameter: 'amount',
      operator: 'greaterThan',
      value: 0
    }])
  }

  const updateCondition = (index: number, updates: Partial<Condition>) => {
    setConditions(conditions.map((c, i) => i === index ? { ...c, ...updates } : c))
  }

  const removeCondition = (index: number) => {
    setConditions(conditions.filter((_, i) => i !== index))
  }

  const getRuleData = (): Rule => ({
    id: rule?.id || `temp-${Date.now()}`,
    name,
    priority: rule?.priority || 999,
    conditions,
    action,
    approverIds: action === 'escalate' ? approverIds : undefined,
    approverGroupId: action === 'escalate' ? approverGroupId : undefined,
    approvalThreshold: action === 'escalate' ? approvalThreshold : undefined,
    isActive: rule?.isActive ?? true
  })

  // Helper to format condition for preview
  const formatConditionPreview = (cond: Condition): string => {
    const { parameter, operator, value } = cond
    if (value === 'any') return 'Any'
    
    if (parameter === 'initiator') {
      const user = users.find(u => u.id === value)
      if (user) return user.name
      const group = userGroups.find(g => g.id === value)
      if (group) return `👥 ${group.name}`
      return String(value)
    }
    if (parameter === 'amount') {
      const op = operator === 'greaterThan' ? '>' : operator === 'lessThan' ? '<' : 
                 operator === 'greaterThanOrEqual' ? '≥' : operator === 'lessThanOrEqual' ? '≤' : '='
      return `${op} $${Number(value).toLocaleString()}`
    }
    if (parameter === 'destinationType') {
      return value === 'internal' ? 'Internal' : value === 'external' ? 'External' : String(value)
    }
    if (parameter === 'destination') {
      const vault = vaults.find(v => v.id === value)
      return vault?.name || String(value)
    }
    if (parameter === 'sourceWallet') {
      // Find wallet by ID in current vault
      const wallet = currentVault.wallets.find(w => w.id === value)
      if (wallet) return wallet.label
      return String(value)
    }
    return String(value)
  }

  const getParamLabel = (param: string): string => {
    const labels: Record<string, string> = {
      'initiator': 'Initiator', 'amount': 'Amount', 'asset': 'Asset',
      'destination': 'Destination', 'destinationType': 'Type', 'sourceWallet': 'Source'
    }
    return labels[param] || param
  }

  const getActionLabel = (act: string): string => {
    return act === 'allow' ? 'Auto Approve' : act === 'deny' ? 'Deny' : 'Require Approval'
  }

  // Compare old and new rule for edit preview
  const getChanges = () => {
    if (!rule) return null
    const changes: { field: string; oldValue: string; newValue: string }[] = []
    
    // Compare name
    if (rule.name !== name) {
      changes.push({ field: 'Name', oldValue: rule.name, newValue: name })
    }
    
    // Compare conditions
    const paramTypes = ['initiator', 'amount', 'asset', 'destination', 'destinationType']
    paramTypes.forEach(param => {
      const oldCond = rule.conditions.find(c => c.parameter === param)
      const newCond = conditions.find(c => c.parameter === param)
      const oldVal = oldCond ? formatConditionPreview(oldCond) : '—'
      const newVal = newCond ? formatConditionPreview(newCond) : '—'
      if (oldVal !== newVal) {
        changes.push({ field: getParamLabel(param), oldValue: oldVal, newValue: newVal })
      }
    })
    
    // Compare action
    if (rule.action !== action) {
      changes.push({ field: 'Action', oldValue: getActionLabel(rule.action), newValue: getActionLabel(action) })
    }
    
    // Compare approvers
    if (action === 'escalate') {
      const oldGroup = userGroups.find(g => g.id === rule.approverGroupId)
      const newGroup = userGroups.find(g => g.id === approverGroupId)
      const oldSigner = rule.action === 'escalate' && oldGroup ? `${rule.approvalThreshold} of ${oldGroup.name}` : '—'
      const newSigner = newGroup ? `${approvalThreshold} of ${newGroup.name}` : '—'
      if (oldSigner !== newSigner) {
        changes.push({ field: 'Approvers', oldValue: oldSigner, newValue: newSigner })
      }
    }
    
    return changes.length > 0 ? changes : null
  }

  const handleSave = () => {
    // For editing existing rules, show confirmation dialog
    if (rule?.id) {
      setShowConfirmDialog(true)
      return
    }
    
    // For new rules, show confirmation dialog too
    setShowConfirmDialog(true)
  }

  const confirmSave = () => {
    // Prevent double submission
    if (isSubmitting) return
    setIsSubmitting(true)
    setShowConfirmDialog(false)
    
    const ruleData = getRuleData()

    if (rule?.id) {
      // Edit existing rule - create change request
      requestPolicyChange({
        type: 'edit_rule',
        policyId,
        proposerId: currentUser.id,
        requiredApprovals: 2,
        newRule: ruleData,
        originalRule: rule,
        description: `Rule "${rule.name}" edited to "${name}".`
      })
    } else {
      // Add new rule - create change request
      requestPolicyChange({
        type: 'add_rule',
        policyId,
        proposerId: currentUser.id,
        requiredApprovals: 2,
        newRule: ruleData,
        description: `New rule "${name}" proposed.`
      })
    }
    onClose()
  }

  const getValueInput = (condition: Condition, index: number) => {
    const selectClasses = "bg-[#475569] border-0 text-white"
    const contentClasses = "bg-[#475569] border-gray-600"
    const itemClasses = "text-white hover:bg-[#334155]"
    
    switch (condition.parameter) {
      case 'initiator':
        return (
          <Select 
            value={condition.value as string} 
            onValueChange={(v) => updateCondition(index, { value: v })}
          >
            <SelectTrigger className={`w-[180px] ${selectClasses}`}>
              <SelectValue placeholder="Select user or group" />
            </SelectTrigger>
            <SelectContent className={contentClasses}>
              <SelectItem value="any" className={`${itemClasses} font-medium`}>Any User</SelectItem>
              <div className="px-2 py-1.5 text-xs text-gray-400 font-medium border-t border-gray-600 mt-1">User Groups</div>
              {userGroups.map(group => (
                <SelectItem key={group.id} value={group.id} className={itemClasses}>
                  👥 {group.name} ({group.memberIds.length})
                </SelectItem>
              ))}
              <div className="px-2 py-1.5 text-xs text-gray-400 font-medium border-t border-gray-600 mt-1">Individual Users</div>
              {users.map(user => (
                <SelectItem key={user.id} value={user.id} className={itemClasses}>{user.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )
      case 'sourceWallet':
        return (
          <Select 
            value={condition.value as string} 
            onValueChange={(v) => updateCondition(index, { value: v })}
          >
            <SelectTrigger className={`w-[200px] ${selectClasses}`}>
              <SelectValue placeholder="Select wallet" />
            </SelectTrigger>
            <SelectContent className={contentClasses}>
              <SelectItem value="any" className={`${itemClasses} font-medium`}>Any</SelectItem>
              <div className="px-2 py-1.5 text-xs text-gray-400 font-medium">{currentVault.name} Wallets</div>
              {currentVault.wallets.map(wallet => (
                <SelectItem key={wallet.id} value={wallet.id} className={itemClasses}>
                  {wallet.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )
      case 'destination': {
        // Hierarchical multi-select dropdown with "Any", "Any Internal", "Any External", and specific addresses
        const currentValue = condition.value
        
        // Get current selected values as array (for specific addresses)
        const selectedValues: string[] = Array.isArray(currentValue) 
          ? currentValue 
          : (currentValue && !['any', 'any-internal', 'any-external'].includes(currentValue as string) 
              ? [currentValue as string] 
              : [])
        
        // Check if a category option is selected
        const isAnySelected = currentValue === 'any'
        const isAnyInternalSelected = currentValue === 'any-internal'
        const isAnyExternalSelected = currentValue === 'any-external'
        
        const handleSelect = (id: string) => {
          // Handle category selections (mutually exclusive with specific selections)
          if (['any', 'any-internal', 'any-external'].includes(id)) {
            updateCondition(index, { value: id, operator: 'equals' })
            setOpenMultiSelect(null)
            return
          }
          
          // Handle specific address toggle
          let newValues: string[]
          if (selectedValues.includes(id)) {
            newValues = selectedValues.filter(v => v !== id)
          } else {
            newValues = [...selectedValues, id]
          }
          
          if (newValues.length === 0) {
            updateCondition(index, { value: 'any', operator: 'equals' })
          } else if (newValues.length === 1) {
            updateCondition(index, { value: newValues[0], operator: 'equals' })
          } else {
            updateCondition(index, { value: newValues, operator: 'in' })
          }
        }
        
        const getDisplayText = () => {
          if (isAnySelected) return 'Any Destination'
          if (isAnyInternalSelected) return 'Any Internal Wallet'
          if (isAnyExternalSelected) return 'Any External Address'
          if (selectedValues.length === 0) return 'Select destination(s)'
          if (selectedValues.length === 1) {
            // Check for wallet in any vault
            for (const vault of vaults) {
              const wallet = vault.wallets.find(w => w.id === selectedValues[0])
              if (wallet) return `🏦 ${vault.name} - ${wallet.label}`
            }
            const addr = externalAddresses.find(a => a.id === selectedValues[0])
            if (addr) return `🌐 ${addr.label}`
            return selectedValues[0]
          }
          return `${selectedValues.length} selected`
        }
        
        return (
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMultiSelect(openMultiSelect === index ? null : index)}
              className={`w-[220px] ${selectClasses} rounded-md px-3 py-2 text-left flex items-center justify-between`}
            >
              <span className="truncate text-sm">{getDisplayText()}</span>
              <svg className="w-4 h-4 ml-2 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            
            {openMultiSelect === index && (
              <div className={`absolute z-50 mt-1 w-[280px] ${contentClasses} rounded-md shadow-lg border border-gray-600 max-h-[350px] overflow-auto`}>
                {/* Category options */}
                <div className="border-b border-gray-600">
                  <div
                    onClick={() => handleSelect('any')}
                    className={`px-3 py-2.5 cursor-pointer flex items-center gap-2 ${itemClasses} font-medium`}
                  >
                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${isAnySelected ? 'border-blue-500 bg-blue-500' : 'border-gray-400'}`}>
                      {isAnySelected && <div className="w-2 h-2 bg-white rounded-full" />}
                    </div>
                    <span>Any Destination</span>
                  </div>
                  <div
                    onClick={() => handleSelect('any-internal')}
                    className={`px-3 py-2.5 cursor-pointer flex items-center gap-2 ${itemClasses}`}
                  >
                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${isAnyInternalSelected ? 'border-blue-500 bg-blue-500' : 'border-gray-400'}`}>
                      {isAnyInternalSelected && <div className="w-2 h-2 bg-white rounded-full" />}
                    </div>
                    <span>🏦 Any Internal Wallet</span>
                  </div>
                  <div
                    onClick={() => handleSelect('any-external')}
                    className={`px-3 py-2.5 cursor-pointer flex items-center gap-2 ${itemClasses}`}
                  >
                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${isAnyExternalSelected ? 'border-blue-500 bg-blue-500' : 'border-gray-400'}`}>
                      {isAnyExternalSelected && <div className="w-2 h-2 bg-white rounded-full" />}
                    </div>
                    <span>🌐 Any External Address</span>
                  </div>
                </div>
                
                {/* Internal Wallets */}
                <div className="px-3 py-1.5 text-xs text-gray-400 bg-gray-700/50 font-medium">Internal Wallets</div>
                {vaults.flatMap(vault => 
                  vault.wallets.map(wallet => (
                    <div
                      key={wallet.id}
                      onClick={() => handleSelect(wallet.id)}
                      className={`px-3 py-2 cursor-pointer flex items-center gap-2 ${itemClasses}`}
                    >
                      <div className={`w-4 h-4 rounded border flex items-center justify-center ${selectedValues.includes(wallet.id) ? 'bg-blue-500 border-blue-500' : 'border-gray-400'}`}>
                        {selectedValues.includes(wallet.id) && <Check className="w-3 h-3 text-white" />}
                      </div>
                      <span className="truncate">🏦 {vault.name} - {wallet.label}</span>
                    </div>
                  ))
                )}
                
                {/* External Addresses */}
                <div className="px-3 py-1.5 text-xs text-gray-400 bg-gray-700/50 font-medium">External Addresses</div>
                {externalAddresses.length === 0 ? (
                  <div className="px-3 py-2 text-sm text-gray-400 italic">No addresses whitelisted</div>
                ) : (
                  externalAddresses.map(addr => (
                    <div
                      key={addr.id}
                      onClick={() => handleSelect(addr.id)}
                      className={`px-3 py-2 cursor-pointer flex items-center gap-2 ${itemClasses}`}
                    >
                      <div className={`w-4 h-4 rounded border flex items-center justify-center ${selectedValues.includes(addr.id) ? 'bg-blue-500 border-blue-500' : 'border-gray-400'}`}>
                        {selectedValues.includes(addr.id) && <Check className="w-3 h-3 text-white" />}
                      </div>
                      <span className="truncate">🌐 {addr.label}</span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )
      }
      case 'asset':
        return (
          <Select 
            value={condition.value as string} 
            onValueChange={(v) => updateCondition(index, { value: v as AssetType })}
          >
            <SelectTrigger className={`w-[160px] ${selectClasses}`}>
              <SelectValue placeholder="Select asset" />
            </SelectTrigger>
            <SelectContent className={contentClasses}>
              <SelectItem value="any" className={`${itemClasses} font-medium`}>Any</SelectItem>
              <SelectItem value="BTC" className={itemClasses}>Bitcoin (BTC)</SelectItem>
              <SelectItem value="ETH" className={itemClasses}>Ethereum (ETH)</SelectItem>
              <SelectItem value="USDC" className={itemClasses}>USD Coin (USDC)</SelectItem>
            </SelectContent>
          </Select>
        )
      case 'amount':
        return (
          <input
            type="number"
            className="w-[140px] bg-[#475569] border-0 rounded-md px-3 py-2 text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:outline-none"
            value={condition.value as number}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => updateCondition(index, { value: Number(e.target.value) })}
            placeholder="Amount in USD"
          />
        )
      default:
        return (
          <input
            className="w-[140px] bg-[#475569] border-0 rounded-md px-3 py-2 text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:outline-none"
            value={condition.value as string}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => updateCondition(index, { value: e.target.value })}
          />
        )
    }
  }

  // Get available approvers based on selection
  const getApproverCount = () => {
    if (approverGroupId) {
      const group = userGroups.find(g => g.id === approverGroupId)
      return group?.memberIds.length || 0
    }
    return approverIds.length
  }

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="w-full max-w-lg bg-[#1e293b] rounded-xl shadow-2xl max-h-[85vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-700">
          <h2 className="text-lg font-semibold text-white">
            {rule ? 'Edit Rule' : 'Create New Rule'}
          </h2>
          <button 
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Rule Name */}
          <div>
            <label className="text-sm font-medium text-white mb-2 block">Rule Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Large BTC transfers require approval"
              className="w-full bg-[#334155] border-0 rounded-lg px-4 py-3 text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          {/* Conditions */}
          <div>
            <label className="text-sm font-medium text-white mb-1 block">Conditions</label>
            <p className="text-sm text-gray-400 mb-4">
              Define when this rule should apply. All conditions must be met (AND logic). Unset conditions default to "Any".
            </p>
            
            <div className="space-y-3">
              {conditions.map((condition, index) => (
                <div key={condition.id} className="flex items-center gap-3 bg-[#334155] rounded-lg p-3">
                  <span className="text-gray-400 text-sm font-medium w-6">IF</span>
                  <Select 
                    value={condition.parameter} 
                    onValueChange={(v) => updateCondition(index, { parameter: v as ConditionParameter })}
                  >
                    <SelectTrigger className="w-[140px] bg-[#475569] border-0 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-[#475569] border-gray-600">
                      {parameterOptions.map(opt => (
                        <SelectItem key={opt.value} value={opt.value} className="text-white hover:bg-[#334155]">
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select 
                    value={condition.operator} 
                    onValueChange={(v) => updateCondition(index, { operator: v as ConditionOperator })}
                  >
                    <SelectTrigger className="w-[120px] bg-[#475569] border-0 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-[#475569] border-gray-600">
                      {getOperatorsForParameter(condition.parameter).map(opt => (
                        <SelectItem key={opt.value} value={opt.value} className="text-white hover:bg-[#334155]">
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="flex-1">
                    {getValueInput(condition, index)}
                  </div>
                  <button 
                    onClick={() => removeCondition(index)}
                    className="text-gray-400 hover:text-white p-1"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <button
              onClick={addCondition}
              className="mt-3 flex items-center gap-2 text-gray-300 hover:text-white bg-transparent border border-gray-600 rounded-lg px-4 py-2 text-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Condition
            </button>
          </div>

          {/* Action */}
          <div>
            <label className="text-sm font-medium text-white mb-2 block">Action</label>
            <div className="grid grid-cols-3 gap-3">
              <button
                onClick={() => setAction('allow')}
                className={`flex flex-col items-center justify-center p-4 rounded-lg border-2 transition-all ${
                  action === 'allow' 
                    ? 'bg-[#1e3a5f] border-blue-500' 
                    : 'bg-[#334155] border-transparent hover:border-gray-500'
                }`}
              >
                <Check className={`w-5 h-5 mb-1 ${action === 'allow' ? 'text-green-400' : 'text-gray-400'}`} />
                <span className="text-white text-sm font-medium">Allow</span>
              </button>
              <button
                onClick={() => setAction('deny')}
                className={`flex flex-col items-center justify-center p-4 rounded-lg border-2 transition-all ${
                  action === 'deny' 
                    ? 'bg-[#1e3a5f] border-blue-500' 
                    : 'bg-[#334155] border-transparent hover:border-gray-500'
                }`}
              >
                <X className={`w-5 h-5 mb-1 ${action === 'deny' ? 'text-red-400' : 'text-gray-400'}`} />
                <span className="text-white text-sm font-medium">Deny</span>
              </button>
              <button
                onClick={() => setAction('escalate')}
                className={`flex flex-col items-center justify-center p-4 rounded-lg border-2 transition-all ${
                  action === 'escalate' 
                    ? 'bg-[#1e3a5f] border-blue-500' 
                    : 'bg-[#334155] border-transparent hover:border-gray-500'
                }`}
              >
                <AlertTriangle className={`w-5 h-5 mb-1 ${action === 'escalate' ? 'text-yellow-400' : 'text-gray-400'}`} />
                <span className="text-white text-sm font-medium">Escalate</span>
              </button>
            </div>
          </div>

          {/* Escalation Settings */}
          {action === 'escalate' && (
            <div className="bg-[#334155] rounded-lg p-4 space-y-4">
              <div>
                <label className="text-sm font-medium text-white mb-2 block">Approver Group</label>
                <Select value={approverGroupId} onValueChange={setApproverGroupId}>
                  <SelectTrigger className="w-full bg-[#475569] border-0 text-white">
                    <SelectValue placeholder="Select approver group" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#475569] border-gray-600">
                    {userGroups.map(group => (
                      <SelectItem key={group.id} value={group.id} className="text-white hover:bg-[#334155]">
                        {group.name} ({group.memberIds.length} members)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium text-white mb-2 block">Required Approvals</label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min={1}
                    max={getApproverCount() || 10}
                    value={approvalThreshold}
                    onChange={(e) => setApprovalThreshold(Number(e.target.value))}
                    className="w-20 bg-[#475569] border-0 rounded-lg px-3 py-2 text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                  <span className="text-sm text-gray-400">
                    of {getApproverCount()} members
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-700">
            <button
              onClick={onClose}
              className="px-6 py-2 rounded-lg border border-gray-500 text-gray-300 hover:bg-gray-700 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={!name}
              className="px-6 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {rule ? 'Save Rule' : 'Create Rule'}
            </button>
          </div>
        </div>
      </div>

      {/* Confirmation Dialog */}
      {showConfirmDialog && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[60] p-4">
          <div className="w-full max-w-lg bg-[#1e293b] rounded-xl shadow-2xl">
            <div className="p-6">
              <h2 className="text-xl font-semibold text-white mb-3">
                {rule ? 'Propose rule edit?' : 'Propose new rule?'}
              </h2>
              <p className="text-gray-400 text-sm mb-4">
                {rule 
                  ? 'This will create a pending edit request for Finance Team approval.'
                  : 'This will create a pending request for Finance Team approval.'
                }
              </p>
              
              {/* Rule Preview */}
              <div className="bg-[#0f172a] rounded-lg p-4 mb-4 space-y-3 text-sm">
                {rule ? (
                  // Edit mode - show changes
                  <>
                    <div className="text-xs text-gray-400 uppercase tracking-wide">Changes to be made:</div>
                    {getChanges()?.map((change, i) => (
                      <div key={i} className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-gray-300">{change.field}:</span>
                        <span className="text-red-400 line-through">{change.oldValue}</span>
                        <ArrowRight className="w-3 h-3 text-gray-500" />
                        <span className="text-green-400 font-medium">{change.newValue}</span>
                      </div>
                    )) || <div className="text-gray-500 italic">No changes detected</div>}
                  </>
                ) : (
                  // Create mode - show new rule summary
                  <>
                    <div className="text-xs text-gray-400 uppercase tracking-wide">New Rule Summary:</div>
                    <div className="text-white font-medium">"{name}"</div>
                    <div className="space-y-1">
                      <div className="text-xs text-gray-400 uppercase tracking-wide mt-2">Conditions:</div>
                      {conditions.filter(c => c.value).map((cond, i) => (
                        <div key={i} className="flex items-center gap-2 text-gray-300">
                          <span className="text-gray-500">•</span>
                          <span className="text-gray-400">{getParamLabel(cond.parameter)}:</span>
                          <span>{formatConditionPreview(cond)}</span>
                        </div>
                      ))}
                      {conditions.filter(c => c.value).length === 0 && (
                        <div className="text-gray-500 italic">No conditions (matches all transfers)</div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-gray-700">
                      <span className="text-gray-400">Action:</span>
                      <Badge className={
                        action === 'allow' ? 'bg-green-900/50 text-green-400 border-green-700' :
                        action === 'deny' ? 'bg-red-900/50 text-red-400 border-red-700' :
                        'bg-yellow-900/50 text-yellow-400 border-yellow-700'
                      }>
                        {getActionLabel(action)}
                      </Badge>
                      {action === 'escalate' && approverGroupId && (
                        <span className="text-gray-400">
                          ({approvalThreshold} of {userGroups.find(g => g.id === approverGroupId)?.name})
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
              
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setShowConfirmDialog(false)}
                  className="px-4 py-2 text-gray-300 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmSave}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
                >
                  {rule ? 'Propose Edit' : 'Propose Rule'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

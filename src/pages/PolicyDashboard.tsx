import { useState, useEffect, useRef } from 'react'
import { useApp } from '@/context/AppContext'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Plus, AlertTriangle, GripVertical, Pencil, Trash2, Clock, Check, X, ArrowRight } from 'lucide-react'
import type { Rule, PolicyChangeRequest, Condition } from '@/types'
import { RuleEditor } from '@/components/rules/RuleEditor'

export function PolicyDashboard() {
  const { 
    currentVault, 
    currentUser, 
    getPoliciesForVault, 
    createPolicy, 
    getUserById, 
    allUserGroups,
    allVaults,
    requestPolicyChange,
    approvePolicyChange,
    isFinanceTeamMember,
    getVaultById
  } = useApp()
  const [editingRule, setEditingRule] = useState<Rule | null>(null)
  const [isCreatingRule, setIsCreatingRule] = useState(false)
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)
  const [activeTab, setActiveTab] = useState<'rules' | 'approvals'>('rules')
  const [approvalFilter, setApprovalFilter] = useState<'pending' | 'approved' | 'rejected'>('pending')
  const dragNode = useRef<HTMLDivElement | null>(null)
  
  // Confirmation dialog state
  const [confirmDialog, setConfirmDialog] = useState<{
    type: 'delete' | 'reorder' | 'edit' | null
    rule?: Rule
    reorderData?: { draggedIndex: number; dropIndex: number; draggedRule: Rule }
  }>({ type: null })
  const [isSubmitting, setIsSubmitting] = useState(false)

  const isFinanceMember = isFinanceTeamMember(currentUser.id)
  
  const policies = getPoliciesForVault(currentVault.id)
  
  // Get all policy change requests from context for the current vault's policy
  const { policyChangeRequests } = useApp()
  const vaultPolicyChanges = policyChangeRequests.filter(r => {
    const policy = policies.find(p => p.id === r.policyId)
    return policy?.vaultId === currentVault.id
  })
  const filteredChanges = vaultPolicyChanges.filter(r => r.status === approvalFilter)
  const pendingCount = vaultPolicyChanges.filter(r => r.status === 'pending').length
  let activePolicy = policies.find(p => p.isActive)
  
  // Auto-create a default policy for the vault if none exists
  useEffect(() => {
    if (policies.length === 0) {
      createPolicy({
        vaultId: currentVault.id,
        name: `${currentVault.name} Policy`,
        description: `Default policy for ${currentVault.name} vault`,
        rules: [],
        isActive: true,
        createdBy: currentUser.id
      })
    }
  }, [currentVault.id, policies.length, createPolicy, currentVault.name, currentUser.id])

  // Re-fetch after potential policy creation
  const updatedPolicies = getPoliciesForVault(currentVault.id)
  activePolicy = updatedPolicies.find(p => p.isActive)
  const rules = activePolicy?.rules.sort((a, b) => a.priority - b.priority) || []


  // Helper to get wallet label by ID
  const getWalletLabel = (walletId: string): string => {
    for (const vault of allVaults) {
      const wallet = vault.wallets.find(w => w.id === walletId)
      if (wallet) return wallet.label
    }
    return walletId
  }

  // Helper to get condition value display
  const getConditionDisplay = (rule: Rule, param: string): string => {
    const condition = rule.conditions.find(c => c.parameter === param)
    if (!condition) return 'Any'
    
    // Handle 'any' value for all condition types
    if (condition.value === 'any') return 'Any'
    
    if (param === 'initiator') {
      const user = getUserById(condition.value as string)
      return user?.name || String(condition.value)
    }
    if (param === 'sourceWallet') {
      // Handle array of wallet IDs
      if (Array.isArray(condition.value)) {
        return condition.value.map(id => getWalletLabel(id)).join(', ')
      }
      return getWalletLabel(condition.value as string)
    }
    if (param === 'destinationType') {
      return condition.value === 'internal' ? 'Internal' : condition.value === 'external' ? 'External' : String(condition.value)
    }
    if (param === 'amount') {
      const op = condition.operator === 'greaterThan' ? '>' : condition.operator === 'lessThan' ? '<' : '='
      return `${op} $${Number(condition.value).toLocaleString()}`
    }
    return String(condition.value)
  }

  // Get action display with signer info for escalate rules
  const getActionDisplay = (rule: Rule) => {
    switch (rule.action) {
      case 'allow':
        return <Badge className="bg-green-100 text-green-700 hover:bg-green-100">Auto Approve</Badge>
      case 'deny':
        return <Badge className="bg-red-100 text-red-700 hover:bg-red-100">Deny</Badge>
      case 'escalate': {
        const group = allUserGroups.find(g => g.id === rule.approverGroupId)
        const signerText = group && rule.approvalThreshold 
          ? `${rule.approvalThreshold} of ${group.name}` 
          : 'Not configured'
        return (
          <div className="flex flex-col gap-0.5">
            <Badge className="bg-yellow-100 text-yellow-700 hover:bg-yellow-100 w-fit">Require Approval</Badge>
            <span className="text-xs text-gray-500">{signerText}</span>
          </div>
        )
      }
      default:
        return <Badge>{rule.action}</Badge>
    }
  }

  // Get signer display for escalate rules (used in change requests comparison)
  const getSignerDisplay = (rule: Rule) => {
    if (rule.action !== 'escalate') return '—'
    const group = allUserGroups.find(g => g.id === rule.approverGroupId)
    if (group && rule.approvalThreshold) {
      return `${rule.approvalThreshold} of ${group.name}`
    }
    return 'Not configured'
  }

  // Helper to format a condition for display
  const formatCondition = (condition: Condition): string => {
    const { parameter, operator, value } = condition
    
    if (value === 'any') return 'Any'
    
    let displayValue = String(value)
    
    if (parameter === 'initiator') {
      const user = getUserById(value as string)
      displayValue = user?.name || String(value)
    } else if (parameter === 'amount') {
      const op = operator === 'greaterThan' ? '>' : operator === 'lessThan' ? '<' : 
                 operator === 'greaterThanOrEqual' ? '≥' : operator === 'lessThanOrEqual' ? '≤' : '='
      displayValue = `${op} $${Number(value).toLocaleString()}`
    } else if (parameter === 'destinationType') {
      displayValue = value === 'internal' ? 'Internal' : value === 'external' ? 'External' : String(value)
    }
    
    return displayValue
  }

  // Helper to get parameter label
  const getParamLabel = (param: string): string => {
    const labels: Record<string, string> = {
      'initiator': 'Initiator',
      'amount': 'Amount',
      'asset': 'Asset',
      'destination': 'Destination',
      'destinationType': 'Type',
      'sourceWallet': 'Source'
    }
    return labels[param] || param
  }

  // Helper to get action label
  const getActionLabel = (action: string): string => {
    switch (action) {
      case 'allow': return 'Auto Approve'
      case 'deny': return 'Deny'
      case 'escalate': return 'Require Approval'
      default: return action
    }
  }

  // Render rule details summary
  const renderRuleDetails = (rule: Rule) => (
    <div className="bg-gray-50 rounded-lg p-3 space-y-2 text-sm">
      <div className="font-medium text-gray-700">Rule: "{rule.name}"</div>
      <div className="space-y-1">
        <div className="text-xs text-gray-500 uppercase tracking-wide">Conditions:</div>
        {rule.conditions.length === 0 ? (
          <div className="text-gray-500 italic">No conditions (matches all transfers)</div>
        ) : (
          rule.conditions.map((cond, i) => (
            <div key={i} className="flex items-center gap-2 text-gray-700">
              <span className="text-gray-500">•</span>
              <span className="font-medium">{getParamLabel(cond.parameter)}:</span>
              <span>{formatCondition(cond)}</span>
            </div>
          ))
        )}
      </div>
      <div className="flex items-center gap-2 pt-1 border-t border-gray-200">
        <span className="text-gray-500">Action:</span>
        <Badge className={
          rule.action === 'allow' ? 'bg-green-100 text-green-700' :
          rule.action === 'deny' ? 'bg-red-100 text-red-700' :
          'bg-yellow-100 text-yellow-700'
        }>
          {getActionLabel(rule.action)}
        </Badge>
        {rule.action === 'escalate' && rule.approverGroupId && (
          <span className="text-gray-600">
            ({rule.approvalThreshold} of {allUserGroups.find(g => g.id === rule.approverGroupId)?.name || 'Group'})
          </span>
        )}
      </div>
    </div>
  )

  // Render change comparison for edits
  const renderChangeComparison = (request: PolicyChangeRequest) => {
    if (request.type !== 'edit_rule' || !request.originalRule || !request.newRule) return null
    
    const changes: { field: string; oldValue: string; newValue: string }[] = []
    
    // Compare conditions
    const oldConditions = request.originalRule.conditions
    const newConditions = request.newRule.conditions
    
    // Check each parameter type
    const paramTypes = ['initiator', 'amount', 'asset', 'destination', 'destinationType']
    paramTypes.forEach(param => {
      const oldCond = oldConditions.find(c => c.parameter === param)
      const newCond = newConditions.find(c => c.parameter === param)
      
      const oldVal = oldCond ? formatCondition(oldCond) : 'Any'
      const newVal = newCond ? formatCondition(newCond) : 'Any'
      
      if (oldVal !== newVal) {
        changes.push({ field: getParamLabel(param), oldValue: oldVal, newValue: newVal })
      }
    })
    
    // Compare action
    if (request.originalRule.action !== request.newRule.action) {
      changes.push({
        field: 'Action',
        oldValue: getActionLabel(request.originalRule.action),
        newValue: getActionLabel(request.newRule.action)
      })
    }
    
    // Compare approvers
    const oldSigner = getSignerDisplay(request.originalRule)
    const newSigner = getSignerDisplay(request.newRule)
    if (oldSigner !== newSigner) {
      changes.push({ field: 'Approvers', oldValue: oldSigner, newValue: newSigner })
    }
    
    // Compare name
    if (request.originalRule.name !== request.newRule.name) {
      changes.push({ field: 'Name', oldValue: request.originalRule.name, newValue: request.newRule.name })
    }
    
    if (changes.length === 0) return null
    
    return (
      <div className="bg-gray-50 rounded-lg p-3 space-y-2 text-sm">
        <div className="text-xs text-gray-500 uppercase tracking-wide">Changes:</div>
        {changes.map((change, i) => (
          <div key={i} className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-gray-700">{change.field}:</span>
            <span className="text-red-600 line-through">{change.oldValue}</span>
            <ArrowRight className="w-3 h-3 text-gray-400" />
            <span className="text-green-600 font-medium">{change.newValue}</span>
          </div>
        ))}
      </div>
    )
  }

  // Drag and drop handlers
  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    setDraggedIndex(index)
    dragNode.current = e.currentTarget
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', index.toString())
    // Add a slight delay to allow the drag image to be captured
    setTimeout(() => {
      if (dragNode.current) {
        dragNode.current.style.opacity = '0.5'
      }
    }, 0)
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (draggedIndex !== index) {
      setDragOverIndex(index)
    }
  }

  const handleDragLeave = () => {
    setDragOverIndex(null)
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, dropIndex: number) => {
    e.preventDefault()
    if (draggedIndex === null || draggedIndex === dropIndex || !activePolicy) return

    // Reorder rules
    const newRules = [...rules]
    const [draggedRule] = newRules.splice(draggedIndex, 1)
    
    // Show confirmation dialog instead of directly creating request
    setConfirmDialog({
      type: 'reorder',
      rule: draggedRule,
      reorderData: { draggedIndex, dropIndex, draggedRule }
    })

    setDraggedIndex(null)
    setDragOverIndex(null)
  }

  // Handle confirmed reorder
  const confirmReorder = () => {
    if (isSubmitting || !confirmDialog.reorderData || !activePolicy) return
    setIsSubmitting(true)
    setConfirmDialog({ type: null })
    
    const { draggedIndex: fromIndex, dropIndex, draggedRule } = confirmDialog.reorderData
    const newRules = [...rules]
    newRules.splice(fromIndex, 1)
    newRules.splice(dropIndex, 0, draggedRule)
    
    const originalOrder = rules.map((r, i) => ({ ruleId: r.id, priority: i + 1 }))
    const newOrder = newRules.map((r, i) => ({ ruleId: r.id, priority: i + 1 }))
    
    requestPolicyChange({
      type: 'reorder_rules',
      policyId: activePolicy.id,
      proposerId: currentUser.id,
      requiredApprovals: 2,
      originalOrder,
      newOrder,
      description: `Rule priority reorder: "${draggedRule.name}" moved from position ${fromIndex + 1} to ${dropIndex + 1}.`
    })
    
    setIsSubmitting(false)
  }

  // Handle confirmed delete
  const confirmDelete = () => {
    if (isSubmitting || !confirmDialog.rule || !activePolicy) return
    setIsSubmitting(true)
    setConfirmDialog({ type: null })
    
    requestPolicyChange({
      type: 'delete_rule',
      policyId: activePolicy.id,
      proposerId: currentUser.id,
      requiredApprovals: 2,
      ruleToDelete: confirmDialog.rule,
      description: `Rule "${confirmDialog.rule.name}" proposed for deletion.`
    })
    
    setIsSubmitting(false)
  }

  const handleDragEnd = () => {
    if (dragNode.current) {
      dragNode.current.style.opacity = '1'
    }
    setDraggedIndex(null)
    setDragOverIndex(null)
    dragNode.current = null
  }

  // Helper to get change type label
  const getChangeTypeLabel = (type: string) => {
    switch (type) {
      case 'add_rule': return 'Rule Add'
      case 'edit_rule': return 'Rule Edit'
      case 'delete_rule': return 'Rule Delete'
      case 'reorder_rules': return 'Priority Change'
      default: return type
    }
  }

  // Helper to get change type badge color
  const getChangeTypeBadge = (type: string) => {
    switch (type) {
      case 'add_rule': return 'bg-green-100 text-green-700 border-green-200'
      case 'edit_rule': return 'bg-blue-100 text-blue-700 border-blue-200'
      case 'delete_rule': return 'bg-red-100 text-red-700 border-red-200'
      case 'reorder_rules': return 'bg-purple-100 text-purple-700 border-purple-200'
      default: return 'bg-gray-100 text-gray-700'
    }
  }

  // Check if current user can approve a change request
  const canApproveChange = (request: PolicyChangeRequest) => {
    if (request.proposerId === currentUser.id) return false
    if (request.approvals.some(a => a.userId === currentUser.id)) return false
    return isFinanceMember
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-[#1a2b4b]">Policy Rules</h1>
          <p className="text-gray-500">
            {currentVault.name} · Generate rules, adjust priority, remove entries
          </p>
        </div>
        {activeTab === 'rules' && (
          <Button 
            className="bg-[#1a56db] hover:bg-[#1e40af] text-white shrink-0"
            onClick={() => setIsCreatingRule(true)}
          >
            <Plus className="w-4 h-4 mr-2" />
            Add New Rule
          </Button>
        )}
      </div>

      {/* Tabs - visible to all users */}
      <div className="flex border-b">
          <button
            onClick={() => setActiveTab('rules')}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'rules'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Policy Rules
          </button>
          <button
            onClick={() => setActiveTab('approvals')}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === 'approvals'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Approvals
            {pendingCount > 0 && (
              <span className="bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                {pendingCount}
              </span>
            )}
          </button>
      </div>

      {/* Finance Team Warning Banner - only show on rules tab */}
      {activeTab === 'rules' && (
        <div className="bg-[#fef3c7] border border-[#f59e0b] rounded-lg px-4 py-3 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[#d97706]" />
          <span className="text-[#92400e] text-sm">
            All modifications require approval from Finance Team
          </span>
        </div>
      )}

      {activeTab === 'rules' ? (
      /* Rules Table */
      <div className="bg-white border rounded-lg overflow-hidden">
        {/* Table Header */}
        <div className="grid grid-cols-[50px_1fr_1fr_1fr_120px_100px_160px] gap-4 px-4 py-3 bg-gray-50 border-b text-xs font-medium text-gray-500 uppercase tracking-wider">
          <div>Prior.</div>
          <div>Initiator</div>
          <div>From</div>
          <div>To</div>
          <div>Amount</div>
          <div>Assets</div>
          <div>Action</div>
        </div>

        {/* Table Body */}
        {rules.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="flex gap-1 mb-4">
              <div className="w-2 h-2 bg-gray-300 rounded-full"></div>
              <div className="w-2 h-2 bg-gray-300 rounded-full"></div>
              <div className="w-2 h-2 bg-gray-300 rounded-full"></div>
              <div className="w-2 h-2 bg-gray-300 rounded-full"></div>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-1">No rules yet</h3>
            <p className="text-gray-500 text-sm mb-4">Add rules to define how transfers should be handled</p>
            <Button 
              variant="outline" 
              className="border-[#1a56db] text-[#1a56db] hover:bg-[#1a56db]/5"
              onClick={() => setIsCreatingRule(true)}
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Your First Rule
            </Button>
          </div>
        ) : (
          <div>
            {rules.map((rule, index) => (
              <div 
                key={rule.id}
                draggable
                onDragStart={(e) => handleDragStart(e, index)}
                onDragOver={(e) => handleDragOver(e, index)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, index)}
                onDragEnd={handleDragEnd}
                className={`grid grid-cols-[50px_1fr_1fr_1fr_120px_100px_160px] gap-4 px-4 py-3 border-b last:border-b-0 items-center text-sm hover:bg-gray-50 group cursor-move transition-all ${
                  dragOverIndex === index ? 'border-t-2 border-t-blue-500 bg-blue-50' : ''
                } ${draggedIndex === index ? 'opacity-50' : ''}`}
              >
                <div className="flex items-center gap-2">
                  <GripVertical className="w-4 h-4 text-gray-400" />
                  <span className="text-gray-600">{index + 1}</span>
                </div>
                <div className="text-gray-900">{getConditionDisplay(rule, 'initiator')}</div>
                <div className="text-gray-600">{getConditionDisplay(rule, 'sourceWallet') || 'Any'}</div>
                <div className="text-gray-600">{getConditionDisplay(rule, 'destination') || 'Any'}</div>
                <div className="text-gray-600">{getConditionDisplay(rule, 'amount')}</div>
                <div className="text-gray-600">{getConditionDisplay(rule, 'asset')}</div>
                <div className="flex items-center justify-between">
                  {getActionDisplay(rule)}
                  <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1">
                    <button 
                      className="p-1 hover:bg-gray-200 rounded"
                      onClick={() => setEditingRule(rule)}
                    >
                      <Pencil className="w-3.5 h-3.5 text-gray-500" />
                    </button>
                    <button 
                      className="p-1 hover:bg-gray-200 rounded"
                      onClick={() => setConfirmDialog({ type: 'delete', rule })}
                    >
                      <Trash2 className="w-3.5 h-3.5 text-gray-500" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      ) : (
        /* Policy Changes Approvals Tab */
        <div className="space-y-4">
          {/* Sub-filter buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setApprovalFilter('pending')}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                approvalFilter === 'pending'
                  ? 'bg-yellow-100 text-yellow-700 border border-yellow-300'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              Pending
              {vaultPolicyChanges.filter(r => r.status === 'pending').length > 0 && (
                <span className="ml-1.5 bg-yellow-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                  {vaultPolicyChanges.filter(r => r.status === 'pending').length}
                </span>
              )}
            </button>
            <button
              onClick={() => setApprovalFilter('approved')}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                approvalFilter === 'approved'
                  ? 'bg-green-100 text-green-700 border border-green-300'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              Approved
              {vaultPolicyChanges.filter(r => r.status === 'approved').length > 0 && (
                <span className="ml-1.5 bg-green-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                  {vaultPolicyChanges.filter(r => r.status === 'approved').length}
                </span>
              )}
            </button>
            <button
              onClick={() => setApprovalFilter('rejected')}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                approvalFilter === 'rejected'
                  ? 'bg-red-100 text-red-700 border border-red-300'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              Rejected
              {vaultPolicyChanges.filter(r => r.status === 'rejected').length > 0 && (
                <span className="ml-1.5 bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                  {vaultPolicyChanges.filter(r => r.status === 'rejected').length}
                </span>
              )}
            </button>
          </div>

          {filteredChanges.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 bg-white border rounded-lg">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                <Check className="w-8 h-8 text-gray-400" />
              </div>
              <h2 className="text-xl font-semibold mb-2">
                {approvalFilter === 'pending' && 'No Pending Changes'}
                {approvalFilter === 'approved' && 'No Approved Changes'}
                {approvalFilter === 'rejected' && 'No Rejected Changes'}
              </h2>
              <p className="text-gray-500 text-center max-w-md">
                {approvalFilter === 'pending' && 'All caught up! There are no policy changes waiting for approval.'}
                {approvalFilter === 'approved' && 'No policy changes have been approved yet.'}
                {approvalFilter === 'rejected' && 'No policy changes have been rejected.'}
              </p>
            </div>
          ) : (
            filteredChanges.map(request => {
              const proposer = getUserById(request.proposerId)
              const vault = getVaultById(request.policyId.split('-')[0]) || currentVault
              const approvedCount = request.approvals.filter(a => a.decision === 'approved').length
              const userApproval = request.approvals.find(a => a.userId === currentUser.id)

              const borderColor = request.status === 'approved' ? 'border-l-green-500' : request.status === 'rejected' ? 'border-l-red-500' : 'border-l-yellow-500'
              const statusBadge = request.status === 'approved' 
                ? <Badge className="bg-green-100 text-green-700 gap-1"><Check className="w-3 h-3" />Approved</Badge>
                : request.status === 'rejected'
                ? <Badge className="bg-red-100 text-red-700 gap-1"><X className="w-3 h-3" />Rejected</Badge>
                : <Badge className="bg-yellow-100 text-yellow-700 gap-1"><Clock className="w-3 h-3" />Pending</Badge>

              return (
                <Card key={request.id} className={`border-l-4 ${borderColor}`}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Badge className={`${getChangeTypeBadge(request.type)} border`}>
                          {getChangeTypeLabel(request.type)}
                        </Badge>
                        <div>
                          <CardTitle className="text-base">
                            {request.newRule?.name || request.ruleToDelete?.name || request.originalRule?.name || 'Policy Change'}
                          </CardTitle>
                          <CardDescription>
                            {vault.name} • Proposed by <strong>{proposer?.name || 'Unknown'}</strong>
                          </CardDescription>
                        </div>
                      </div>
                      {statusBadge}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Detailed Change Information */}
                    {request.type === 'add_rule' && request.newRule && (
                      <div>
                        <div className="text-xs text-gray-500 uppercase tracking-wide mb-2">New Rule Details:</div>
                        {renderRuleDetails(request.newRule)}
                      </div>
                    )}
                    
                    {request.type === 'edit_rule' && (
                      <div>
                        <div className="text-xs text-gray-500 uppercase tracking-wide mb-2">Rule Modifications:</div>
                        {renderChangeComparison(request) || (
                          <div className="text-gray-500 text-sm italic">No changes detected</div>
                        )}
                      </div>
                    )}
                    
                    {request.type === 'delete_rule' && request.ruleToDelete && (
                      <div>
                        <div className="text-xs text-gray-500 uppercase tracking-wide mb-2">Rule to be Deleted:</div>
                        {renderRuleDetails(request.ruleToDelete)}
                      </div>
                    )}
                    
                    {request.type === 'reorder_rules' && request.newOrder && request.originalOrder && (
                      <div className="bg-gray-50 rounded-lg p-3 space-y-2 text-sm">
                        <div className="text-xs text-gray-500 uppercase tracking-wide">Priority Changes:</div>
                        {request.newOrder.map((item) => {
                          const oldPriority = request.originalOrder?.find(o => o.ruleId === item.ruleId)?.priority
                          const rule = rules.find(r => r.id === item.ruleId)
                          if (oldPriority === item.priority) return null
                          return (
                            <div key={item.ruleId} className="flex items-center gap-2">
                              <span className="font-medium text-gray-700">"{rule?.name || 'Rule'}":</span>
                              <span className="text-red-600">#{oldPriority}</span>
                              <ArrowRight className="w-3 h-3 text-gray-400" />
                              <span className="text-green-600 font-medium">#{item.priority}</span>
                            </div>
                          )
                        })}
                      </div>
                    )}

                    {/* Audit Timeline */}
                    <div className="border-t pt-4">
                      <div className="text-xs text-gray-500 uppercase tracking-wide mb-2">Audit Timeline</div>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="text-gray-500">Proposed:</span>
                          <p className="font-medium">{request.createdAt.toLocaleString()}</p>
                        </div>
                        <div>
                          <span className="text-gray-500">Resolved:</span>
                          <p className="font-medium">{request.resolvedAt?.toLocaleString() || 'Pending'}</p>
                        </div>
                      </div>
                    </div>

                    {/* Approval Progress */}
                    <div className="border-t pt-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Clock className="w-4 h-4 text-gray-400" />
                        <span className="text-sm font-medium">Approval Status:</span>
                        <span className="text-sm text-gray-600">
                          {approvedCount}/{request.requiredApprovals} of Finance Team
                        </span>
                      </div>
                      
                      {request.status === 'pending' && (
                        <p className="text-sm text-gray-500">
                          Awaiting approval from Finance Team members.
                        </p>
                      )}

                      {/* Existing approvals */}
                      {request.approvals.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-2">
                          {request.approvals.map(approval => {
                            const approver = getUserById(approval.userId)
                            return (
                              <Badge 
                                key={approval.userId} 
                                className={`gap-1 ${approval.decision === 'approved' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}
                              >
                                {approval.decision === 'approved' ? (
                                  <Check className="w-3 h-3" />
                                ) : (
                                  <X className="w-3 h-3" />
                                )}
                                {approver?.name || 'Unknown'}
                              </Badge>
                            )
                          })}
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="border-t pt-4 flex items-center justify-between">
                      {userApproval ? (
                        <div className="text-sm text-gray-500">
                          You have already {userApproval.decision} this change
                        </div>
                      ) : request.proposerId === currentUser.id ? (
                        <div className="text-sm text-gray-500">
                          You cannot approve your own change request
                        </div>
                      ) : !isFinanceMember ? (
                        <div className="text-sm text-gray-500">
                          Only Finance Team members can approve changes
                        </div>
                      ) : (
                        <div className="text-sm text-gray-500">
                          Your decision is required
                        </div>
                      )}
                      
                      {canApproveChange(request) && (
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => approvePolicyChange(request.id, currentUser.id, 'rejected')}
                          >
                            <X className="w-4 h-4 mr-1" />
                            Reject
                          </Button>
                          <Button
                            size="sm"
                            className="bg-green-600 hover:bg-green-700 text-white"
                            onClick={() => approvePolicyChange(request.id, currentUser.id, 'approved')}
                          >
                            <Check className="w-4 h-4 mr-1" />
                            Approve
                          </Button>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )
            })
          )}
        </div>
      )}

      {/* Default Behavior Footer - only show when there are no rules and on rules tab */}
      {activeTab === 'rules' && rules.length === 0 && (
        <div className="bg-[#fef3c7] border border-[#fcd34d] rounded-lg px-4 py-3">
          <p className="text-[#92400e] font-medium text-sm">Default Behavior</p>
          <p className="text-[#a16207] text-sm">
            If no rule matches a transfer, it will be <strong>denied</strong> by default.
          </p>
        </div>
      )}

      {/* Rule Editor Modal */}
      {(isCreatingRule || editingRule) && activePolicy && (
        <RuleEditor
          policyId={activePolicy.id}
          rule={editingRule}
          onClose={() => {
            setIsCreatingRule(false)
            setEditingRule(null)
          }}
        />
      )}

      {/* Confirmation Dialog */}
      {confirmDialog.type && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-md bg-[#1e293b] rounded-xl shadow-2xl">
            <div className="p-6">
              {confirmDialog.type === 'delete' && (
                <>
                  <h2 className="text-xl font-semibold text-white mb-3">Propose rule deletion?</h2>
                  <p className="text-gray-400 text-sm mb-6">
                    This will create a pending deletion request for Finance Team approval. 
                    The rule will not be removed until the required approvals are received.
                  </p>
                </>
              )}
              {confirmDialog.type === 'reorder' && (
                <>
                  <h2 className="text-xl font-semibold text-white mb-3">Propose priority change?</h2>
                  <p className="text-gray-400 text-sm mb-6">
                    This will create a pending request to change the rule priority. 
                    The change will not take effect until the required Finance Team approvals are received.
                  </p>
                </>
              )}
              {confirmDialog.type === 'edit' && (
                <>
                  <h2 className="text-xl font-semibold text-white mb-3">Propose rule edit?</h2>
                  <p className="text-gray-400 text-sm mb-6">
                    This will create a pending edit request for Finance Team approval. 
                    The rule will not be modified until the required approvals are received.
                  </p>
                </>
              )}
              
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setConfirmDialog({ type: null })}
                  className="px-4 py-2 text-gray-300 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    if (confirmDialog.type === 'delete') confirmDelete()
                    else if (confirmDialog.type === 'reorder') confirmReorder()
                    else setConfirmDialog({ type: null })
                  }}
                  className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg transition-colors"
                >
                  {confirmDialog.type === 'delete' && 'Propose Delete'}
                  {confirmDialog.type === 'reorder' && 'Propose Change'}
                  {confirmDialog.type === 'edit' && 'Propose Edit'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

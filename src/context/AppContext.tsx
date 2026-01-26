import { createContext, useContext, useState, useCallback, type ReactNode } from 'react'
import type { User, UserGroup, Vault, Policy, Transfer, Rule, PolicyChangeRequest } from '@/types'
import { users, userGroups, vaults, initialPolicies, initialTransfers } from '@/data/mockData'

interface AppState {
  currentUser: User
  currentVault: Vault
  policies: Policy[]
  transfers: Transfer[]
  groups: UserGroup[]
  policyChangeRequests: PolicyChangeRequest[]
}

interface AppContextType extends AppState {
  setCurrentUser: (user: User) => void
  setCurrentVault: (vault: Vault) => void
  // Policy operations
  createPolicy: (policy: Omit<Policy, 'id' | 'createdAt' | 'updatedAt'>) => void
  updatePolicy: (id: string, updates: Partial<Policy>) => void
  deletePolicy: (id: string) => void
  togglePolicyActive: (id: string) => void
  // Rule operations
  addRule: (policyId: string, rule: Omit<Rule, 'id'>) => void
  updateRule: (policyId: string, ruleId: string, updates: Partial<Rule>) => void
  deleteRule: (policyId: string, ruleId: string) => void
  reorderRules: (policyId: string, ruleIds: string[]) => void
  // Transfer operations
  createTransfer: (transfer: Omit<Transfer, 'id' | 'createdAt' | 'updatedAt' | 'approvals'>) => void
  approveTransfer: (transferId: string, userId: string, decision: 'approved' | 'rejected') => void
  // Group operations
  createGroup: (name: string, memberIds: string[]) => void
  updateGroup: (groupId: string, updates: Partial<UserGroup>) => void
  deleteGroup: (groupId: string) => void
  addMemberToGroup: (groupId: string, userId: string) => void
  removeMemberFromGroup: (groupId: string, userId: string) => void
  // Policy change request operations
  requestPolicyChange: (request: Omit<PolicyChangeRequest, 'id' | 'createdAt' | 'status' | 'approvals'>) => void
  approvePolicyChange: (requestId: string, userId: string, decision: 'approved' | 'rejected') => void
  getPendingPolicyChanges: () => PolicyChangeRequest[]
  isFinanceTeamMember: (userId: string) => boolean
  // Helpers
  getPoliciesForVault: (vaultId: string) => Policy[]
  getPendingTransfers: () => Transfer[]
  getUserById: (id: string) => User | undefined
  getVaultById: (id: string) => Vault | undefined
  allUsers: User[]
  allVaults: Vault[]
  allUserGroups: UserGroup[]
}

const AppContext = createContext<AppContextType | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User>(users[0])
  const [currentVault, setCurrentVault] = useState<Vault>(vaults[0])
  const [policies, setPolicies] = useState<Policy[]>(initialPolicies)
  const [transfers, setTransfers] = useState<Transfer[]>(initialTransfers)
  const [groups, setGroups] = useState<UserGroup[]>(userGroups)
  const [policyChangeRequests, setPolicyChangeRequests] = useState<PolicyChangeRequest[]>([])

  // Generate unique IDs
  const generateId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

  // Policy operations
  const createPolicy = useCallback((policy: Omit<Policy, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date()
    setPolicies(prev => [...prev, {
      ...policy,
      id: generateId('policy'),
      createdAt: now,
      updatedAt: now
    }])
  }, [])

  const updatePolicy = useCallback((id: string, updates: Partial<Policy>) => {
    setPolicies(prev => prev.map(p => 
      p.id === id ? { ...p, ...updates, updatedAt: new Date() } : p
    ))
  }, [])

  const deletePolicy = useCallback((id: string) => {
    setPolicies(prev => prev.filter(p => p.id !== id))
  }, [])

  const togglePolicyActive = useCallback((id: string) => {
    setPolicies(prev => prev.map(p => 
      p.id === id ? { ...p, isActive: !p.isActive, updatedAt: new Date() } : p
    ))
  }, [])

  // Rule operations
  const addRule = useCallback((policyId: string, rule: Omit<Rule, 'id'>) => {
    setPolicies(prev => prev.map(p => {
      if (p.id !== policyId) return p
      const newRule: Rule = {
        ...rule,
        id: generateId('rule'),
        conditions: rule.conditions.map(c => ({ ...c, id: generateId('cond') }))
      }
      return { ...p, rules: [...p.rules, newRule], updatedAt: new Date() }
    }))
  }, [])

  const updateRule = useCallback((policyId: string, ruleId: string, updates: Partial<Rule>) => {
    setPolicies(prev => prev.map(p => {
      if (p.id !== policyId) return p
      return {
        ...p,
        rules: p.rules.map(r => r.id === ruleId ? { ...r, ...updates } : r),
        updatedAt: new Date()
      }
    }))
  }, [])

  const deleteRule = useCallback((policyId: string, ruleId: string) => {
    setPolicies(prev => prev.map(p => {
      if (p.id !== policyId) return p
      return {
        ...p,
        rules: p.rules.filter(r => r.id !== ruleId),
        updatedAt: new Date()
      }
    }))
  }, [])

  const reorderRules = useCallback((policyId: string, ruleIds: string[]) => {
    setPolicies(prev => prev.map(p => {
      if (p.id !== policyId) return p
      const reorderedRules = ruleIds.map((id, index) => {
        const rule = p.rules.find(r => r.id === id)
        return rule ? { ...rule, priority: index + 1 } : null
      }).filter((r): r is Rule => r !== null)
      return { ...p, rules: reorderedRules, updatedAt: new Date() }
    }))
  }, [])

  // Transfer operations
  const createTransfer = useCallback((transfer: Omit<Transfer, 'id' | 'createdAt' | 'updatedAt' | 'approvals'>) => {
    const now = new Date()
    setTransfers(prev => [...prev, {
      ...transfer,
      id: generateId('transfer'),
      approvals: [],
      createdAt: now,
      updatedAt: now
    }])
  }, [])

  const approveTransfer = useCallback((transferId: string, userId: string, decision: 'approved' | 'rejected') => {
    setTransfers(prev => prev.map(t => {
      if (t.id !== transferId) return t
      
      // Check if user already approved
      if (t.approvals.some(a => a.userId === userId)) return t
      
      const newApprovals = [...t.approvals, { userId, decision, timestamp: new Date() }]
      const approvedCount = newApprovals.filter(a => a.decision === 'approved').length
      const hasRejection = newApprovals.some(a => a.decision === 'rejected')
      
      let newStatus = t.status
      if (hasRejection) {
        newStatus = 'rejected'
      } else if (approvedCount >= (t.requiredApprovals || 1)) {
        newStatus = 'approved'
      }
      
      return { ...t, approvals: newApprovals, status: newStatus, updatedAt: new Date() }
    }))
  }, [])

  // Helpers
  const getPoliciesForVault = useCallback((vaultId: string) => {
    return policies.filter(p => p.vaultId === vaultId)
  }, [policies])

  const getPendingTransfers = useCallback(() => {
    return transfers.filter(t => t.status === 'pending_approval')
  }, [transfers])

  const getUserById = useCallback((id: string) => {
    return users.find(u => u.id === id)
  }, [])

  const getVaultById = useCallback((id: string) => {
    return vaults.find(v => v.id === id)
  }, [])

  // Group operations
  const createGroup = useCallback((name: string, memberIds: string[]) => {
    setGroups(prev => [...prev, {
      id: generateId('group'),
      name,
      memberIds
    }])
  }, [])

  const updateGroup = useCallback((groupId: string, updates: Partial<UserGroup>) => {
    setGroups(prev => prev.map(g => 
      g.id === groupId ? { ...g, ...updates } : g
    ))
  }, [])

  const deleteGroup = useCallback((groupId: string) => {
    setGroups(prev => prev.filter(g => g.id !== groupId))
  }, [])

  const addMemberToGroup = useCallback((groupId: string, userId: string) => {
    setGroups(prev => prev.map(g => {
      if (g.id !== groupId) return g
      if (g.memberIds.includes(userId)) return g
      return { ...g, memberIds: [...g.memberIds, userId] }
    }))
  }, [])

  const removeMemberFromGroup = useCallback((groupId: string, userId: string) => {
    setGroups(prev => prev.map(g => {
      if (g.id !== groupId) return g
      return { ...g, memberIds: g.memberIds.filter(id => id !== userId) }
    }))
  }, [])

  // Check if user is in Finance Team
  const isFinanceTeamMember = useCallback((userId: string) => {
    const financeGroup = groups.find(g => g.name.toLowerCase().includes('finance'))
    return financeGroup ? financeGroup.memberIds.includes(userId) : false
  }, [groups])

  // Policy change request operations
  const requestPolicyChange = useCallback((request: Omit<PolicyChangeRequest, 'id' | 'createdAt' | 'status' | 'approvals'>) => {
    const financeGroup = groups.find(g => g.name.toLowerCase().includes('finance'))
    const requiredApprovals = request.requiredApprovals || (financeGroup ? Math.min(2, financeGroup.memberIds.length) : 1)
    
    // Check if proposer is Finance Team member - auto-approve their request
    const isProposerFinanceMember = financeGroup?.memberIds.includes(request.proposerId) || false
    const initialApprovals = isProposerFinanceMember 
      ? [{ userId: request.proposerId, decision: 'approved' as const, timestamp: new Date() }]
      : []
    
    // Check if auto-approved (Finance member proposing with only 1 required approval remaining)
    const approvedCount = initialApprovals.filter(a => a.decision === 'approved').length
    const isAutoApproved = approvedCount >= requiredApprovals
    
    if (isAutoApproved) {
      // Apply the change immediately
      if (request.type === 'add_rule' && request.newRule) {
        addRule(request.policyId, request.newRule)
      } else if (request.type === 'edit_rule' && request.newRule) {
        updateRule(request.policyId, request.newRule.id, request.newRule)
      } else if (request.type === 'delete_rule' && request.ruleToDelete) {
        deleteRule(request.policyId, request.ruleToDelete.id)
      } else if (request.type === 'reorder_rules' && request.newOrder) {
        const ruleIds = request.newOrder.sort((a, b) => a.priority - b.priority).map(o => o.ruleId)
        reorderRules(request.policyId, ruleIds)
      }
      // Still create the request record but mark as approved
      setPolicyChangeRequests(prev => [...prev, {
        ...request,
        id: generateId('pcr'),
        createdAt: new Date(),
        status: 'approved',
        approvals: initialApprovals,
        requiredApprovals
      }])
    } else {
      // Create pending request with auto-approval from proposer if Finance member
      setPolicyChangeRequests(prev => [...prev, {
        ...request,
        id: generateId('pcr'),
        createdAt: new Date(),
        status: 'pending',
        approvals: initialApprovals,
        requiredApprovals
      }])
    }
  }, [groups, addRule, updateRule, deleteRule, reorderRules])

  const approvePolicyChange = useCallback((requestId: string, userId: string, decision: 'approved' | 'rejected') => {
    // Find the request first to check if we should apply changes
    const request = policyChangeRequests.find(r => r.id === requestId)
    if (!request) return
    
    // Check if user already voted
    if (request.approvals.some(a => a.userId === userId)) return
    
    // Check if already processed
    if (request.status !== 'pending') return
    
    const newApprovals = [...request.approvals, { userId, decision, timestamp: new Date() }]
    const approvedCount = newApprovals.filter(a => a.decision === 'approved').length
    const hasRejection = newApprovals.some(a => a.decision === 'rejected')
    
    let newStatus: 'pending' | 'approved' | 'rejected' = request.status
    let shouldApplyChange = false
    
    if (hasRejection) {
      newStatus = 'rejected'
    } else if (approvedCount >= request.requiredApprovals) {
      newStatus = 'approved'
      shouldApplyChange = true
    }
    
    // Update state first
    setPolicyChangeRequests(prev => prev.map(req => 
      req.id === requestId 
        ? { ...req, approvals: newApprovals, status: newStatus }
        : req
    ))
    
    // Apply change AFTER state update, outside the state updater
    if (shouldApplyChange) {
      if (request.type === 'add_rule' && request.newRule) {
        addRule(request.policyId, request.newRule)
      } else if (request.type === 'edit_rule' && request.newRule) {
        updateRule(request.policyId, request.newRule.id, request.newRule)
      } else if (request.type === 'delete_rule' && request.ruleToDelete) {
        deleteRule(request.policyId, request.ruleToDelete.id)
      } else if (request.type === 'reorder_rules' && request.newOrder) {
        const ruleIds = request.newOrder.sort((a, b) => a.priority - b.priority).map(o => o.ruleId)
        reorderRules(request.policyId, ruleIds)
      }
    }
  }, [policyChangeRequests, addRule, updateRule, deleteRule, reorderRules])

  const getPendingPolicyChanges = useCallback(() => {
    return policyChangeRequests.filter(r => r.status === 'pending')
  }, [policyChangeRequests])

  const value: AppContextType = {
    currentUser,
    currentVault,
    policies,
    transfers,
    groups,
    policyChangeRequests,
    setCurrentUser,
    setCurrentVault,
    createPolicy,
    updatePolicy,
    deletePolicy,
    togglePolicyActive,
    addRule,
    updateRule,
    deleteRule,
    reorderRules,
    createTransfer,
    approveTransfer,
    createGroup,
    updateGroup,
    deleteGroup,
    addMemberToGroup,
    removeMemberFromGroup,
    requestPolicyChange,
    approvePolicyChange,
    getPendingPolicyChanges,
    isFinanceTeamMember,
    getPoliciesForVault,
    getPendingTransfers,
    getUserById,
    getVaultById,
    allUsers: users,
    allVaults: vaults,
    allUserGroups: groups
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const context = useContext(AppContext)
  if (!context) {
    throw new Error('useApp must be used within AppProvider')
  }
  return context
}

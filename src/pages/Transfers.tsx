import { useState } from 'react'
import { useApp } from '@/context/AppContext'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowRight, Clock, CheckCircle, XCircle, Plus, X, AlertTriangle, Check, CheckCircle2 } from 'lucide-react'
import { assetInfo } from '@/data/mockData'
import { evaluateTransfer } from '@/utils/policyEngine'
import type { AssetType, DestinationType, TransferStatus } from '@/types'

export function Transfers() {
  const { currentVault, currentUser, transfers, getUserById, getVaultById, allVaults, createTransfer, getPendingTransfers, approveTransfer, policies } = useApp()
  const [showNewTransfer, setShowNewTransfer] = useState(false)
  const [activeTab, setActiveTab] = useState<'history' | 'approvals'>('history')
  const [approvalFilter, setApprovalFilter] = useState<'pending' | 'approved' | 'rejected'>('pending')

  // Filter transfers for current vault
  const vaultTransfers = transfers.filter(t => t.sourceVaultId === currentVault.id)
  const pendingTransfers = getPendingTransfers()
  
  // Filter transfers by approval status for the Approvals tab
  const getFilteredApprovals = () => {
    const escalatedTransfers = vaultTransfers.filter(t => 
      t.status === 'pending_approval' || t.status === 'approved' || t.status === 'rejected'
    )
    switch (approvalFilter) {
      case 'pending': return escalatedTransfers.filter(t => t.status === 'pending_approval')
      case 'approved': return escalatedTransfers.filter(t => t.status === 'approved')
      case 'rejected': return escalatedTransfers.filter(t => t.status === 'rejected')
    }
  }
  const filteredApprovals = getFilteredApprovals()
  const pendingApprovalsCount = vaultTransfers.filter(t => t.status === 'pending_approval').length

  // Approval helpers
  const canApprove = (transfer: typeof pendingTransfers[0]) => {
    if (transfer.initiatorId === currentUser.id) return false
    if (transfer.approvals.some(a => a.userId === currentUser.id)) return false
    return true
  }

  const getRuleName = (ruleId: string | undefined) => {
    if (!ruleId) return 'Unknown Rule'
    for (const policy of policies) {
      const rule = policy.rules.find(r => r.id === ruleId)
      if (rule) return rule.name
    }
    return 'Unknown Rule'
  }

  const formatAmountUSD = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0
    }).format(amount)
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
      case 'allowed':
        return <Badge className="bg-green-100 text-green-700">Approved</Badge>
      case 'rejected':
      case 'denied':
        return <Badge className="bg-red-100 text-red-700">Rejected</Badge>
      case 'pending':
      case 'pending_approval':
        return <Badge className="bg-yellow-100 text-yellow-700">Pending</Badge>
      default:
        return <Badge className="bg-gray-100 text-gray-700">{status}</Badge>
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'approved':
      case 'allowed':
        return <CheckCircle className="w-5 h-5 text-green-500" />
      case 'rejected':
      case 'denied':
        return <XCircle className="w-5 h-5 text-red-500" />
      case 'pending':
      case 'pending_approval':
        return <Clock className="w-5 h-5 text-yellow-500" />
      default:
        return null
    }
  }

  const formatAmount = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0
    }).format(amount)
  }

  // New Transfer form state
  const [asset, setAsset] = useState<AssetType>('BTC')
  const [amount, setAmount] = useState('')
  const [destinationType, setDestinationType] = useState<DestinationType>('internal')
  const [destinationVaultId, setDestinationVaultId] = useState('')
  const [destinationAddress, setDestinationAddress] = useState('')

  const otherVaults = allVaults.filter(v => v.id !== currentVault.id)

  const handleCreateTransfer = () => {
    if (!amount || Number(amount) <= 0) return
    if (destinationType === 'internal' && !destinationVaultId) return
    if (destinationType === 'external' && !destinationAddress) return

    // Build transfer object for evaluation
    const transferData = {
      sourceVaultId: currentVault.id,
      destinationType,
      destinationVaultId: destinationType === 'internal' ? destinationVaultId : undefined,
      destinationAddress: destinationType === 'external' ? destinationAddress : undefined,
      amount: Number(amount),
      asset,
      initiatorId: currentUser.id,
    }

    // Evaluate transfer against policy rules
    const activePolicy = policies.find(p => p.vaultId === currentVault.id && p.isActive)
    const result = evaluateTransfer(transferData, activePolicy || null)

    // Map evaluation result to transfer status
    let status: TransferStatus
    if (result.action === 'deny') {
      status = 'denied'
    } else if (result.action === 'allow') {
      status = 'allowed'
    } else {
      status = 'pending_approval'
    }

    createTransfer({
      ...transferData,
      status,
      matchedRuleId: result.matchedRule?.id,
      requiredApprovals: result.matchedRule?.approvalThreshold,
    })

    // Reset form
    setShowNewTransfer(false)
    setAmount('')
    setDestinationVaultId('')
    setDestinationAddress('')
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#1a2b4b]">Transfers</h1>
          <p className="text-gray-500">
            View transfer history for {currentVault.name}
          </p>
        </div>
        <button
          onClick={() => setShowNewTransfer(true)}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Transfer
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b">
        <button
          onClick={() => setActiveTab('history')}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'history'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Transfer History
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
          {pendingApprovalsCount > 0 && (
            <span className="bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full">
              {pendingApprovalsCount}
            </span>
          )}
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'history' ? (
        <div className="bg-white border rounded-lg overflow-hidden">
          {/* Table Header */}
        <div className="grid grid-cols-[1fr_120px_120px_120px_100px_100px] gap-4 px-4 py-3 bg-gray-50 border-b text-xs font-medium text-gray-500 uppercase tracking-wider">
          <div>Transfer</div>
          <div>Amount</div>
          <div>Asset</div>
          <div>Destination</div>
          <div>Status</div>
          <div>Date</div>
        </div>

        {/* Table Body */}
        {vaultTransfers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mb-4">
              <ArrowRight className="w-6 h-6 text-gray-400" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-1">No transfers yet</h3>
            <p className="text-gray-500 text-sm">Transfers from this vault will appear here</p>
          </div>
        ) : (
          <div>
            {vaultTransfers.map((transfer) => {
              const initiator = getUserById(transfer.initiatorId)
              const destVault = transfer.destinationVaultId ? getVaultById(transfer.destinationVaultId) : null
              
              return (
                <div 
                  key={transfer.id}
                  className="grid grid-cols-[1fr_120px_120px_120px_100px_100px] gap-4 px-4 py-4 border-b last:border-b-0 items-center text-sm hover:bg-gray-50"
                >
                  <div className="flex items-center gap-3">
                    {getStatusIcon(transfer.status)}
                    <div>
                      <div className="font-medium text-gray-900">
                        {initiator?.name || 'Unknown'}
                      </div>
                      <div className="text-xs text-gray-500">
                        {transfer.destinationType === 'internal' ? 'Internal transfer' : 'External transfer'}
                      </div>
                    </div>
                  </div>
                  <div className="font-medium text-gray-900">
                    {formatAmount(transfer.amount)}
                  </div>
                  <div className="text-gray-600">
                    {transfer.asset}
                  </div>
                  <div className="text-gray-600 truncate">
                    {destVault?.name || transfer.destinationAddress || 'External'}
                  </div>
                  <div>
                    {getStatusBadge(transfer.status)}
                  </div>
                  <div className="text-gray-500 text-xs">
                    {transfer.createdAt.toLocaleDateString()}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
      ) : (
        /* Transfer Approvals Section */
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
              {vaultTransfers.filter(t => t.status === 'pending_approval').length > 0 && (
                <span className="ml-1.5 bg-yellow-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                  {vaultTransfers.filter(t => t.status === 'pending_approval').length}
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
              {vaultTransfers.filter(t => t.status === 'approved').length > 0 && (
                <span className="ml-1.5 bg-green-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                  {vaultTransfers.filter(t => t.status === 'approved').length}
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
              {vaultTransfers.filter(t => t.status === 'rejected').length > 0 && (
                <span className="ml-1.5 bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                  {vaultTransfers.filter(t => t.status === 'rejected').length}
                </span>
              )}
            </button>
          </div>

          {filteredApprovals.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 bg-white border rounded-lg">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                <CheckCircle2 className="w-8 h-8 text-gray-400" />
              </div>
              <h2 className="text-xl font-semibold mb-2">
                {approvalFilter === 'pending' && 'No Pending Approvals'}
                {approvalFilter === 'approved' && 'No Approved Transfers'}
                {approvalFilter === 'rejected' && 'No Rejected Transfers'}
              </h2>
              <p className="text-gray-500 text-center max-w-md">
                {approvalFilter === 'pending' && 'All caught up! There are no transfers waiting for approval.'}
                {approvalFilter === 'approved' && 'No transfers have been approved yet.'}
                {approvalFilter === 'rejected' && 'No transfers have been rejected.'}
              </p>
            </div>
          ) : (
            filteredApprovals.map(transfer => {
              const initiator = getUserById(transfer.initiatorId)
              const sourceVault = getVaultById(transfer.sourceVaultId)
              const destVault = transfer.destinationVaultId ? getVaultById(transfer.destinationVaultId) : null
              const asset = assetInfo[transfer.asset]
              const approvedCount = transfer.approvals.filter(a => a.decision === 'approved').length
              const userApproval = transfer.approvals.find(a => a.userId === currentUser.id)

              const iconBg = transfer.status === 'approved' ? 'bg-green-100' : transfer.status === 'rejected' ? 'bg-red-100' : 'bg-yellow-100'
              const iconColor = transfer.status === 'approved' ? 'text-green-600' : transfer.status === 'rejected' ? 'text-red-600' : 'text-yellow-600'
              const StatusIcon = transfer.status === 'approved' ? CheckCircle : transfer.status === 'rejected' ? XCircle : AlertTriangle
              const statusBadge = transfer.status === 'approved' 
                ? <Badge className="bg-green-100 text-green-700 gap-1"><Check className="w-3 h-3" />Approved</Badge>
                : transfer.status === 'rejected'
                ? <Badge className="bg-red-100 text-red-700 gap-1"><X className="w-3 h-3" />Rejected</Badge>
                : <Badge className="bg-yellow-100 text-yellow-700 gap-1"><Clock className="w-3 h-3" />Pending</Badge>

              return (
                <Card key={transfer.id}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 ${iconBg} rounded-full flex items-center justify-center`}>
                          <StatusIcon className={`w-5 h-5 ${iconColor}`} />
                        </div>
                        <div>
                          <CardTitle className="text-lg">
                            {asset.icon} {formatAmountUSD(transfer.amount)} {transfer.asset}
                          </CardTitle>
                          <CardDescription>
                            Initiated by <strong>{initiator?.name || 'Unknown'}</strong>
                          </CardDescription>
                        </div>
                      </div>
                      {statusBadge}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Transfer Details */}
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-gray-500">From:</span>
                        <p className="font-medium">{sourceVault?.name || 'Unknown Vault'}</p>
                      </div>
                      <div>
                        <span className="text-gray-500">To:</span>
                        <div className="font-medium flex items-center gap-2">
                          {destVault?.name || transfer.destinationAddress || 'External Address'}
                          {transfer.destinationType === 'external' && (
                            <Badge variant="outline" className="text-xs">External</Badge>
                          )}
                        </div>
                      </div>
                      <div>
                        <span className="text-gray-500">Matched Rule:</span>
                        <p className="font-medium">{getRuleName(transfer.matchedRuleId)}</p>
                      </div>
                      <div>
                        <span className="text-gray-500">Required:</span>
                        <p className="font-medium">{transfer.requiredApprovals} approvals</p>
                      </div>
                    </div>

                    {/* Approval Progress */}
                    <div className="border-t pt-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium">Approval Progress</span>
                        <span className="text-sm text-gray-500">
                          {approvedCount} of {transfer.requiredApprovals} required
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2 mb-3">
                        <div 
                          className="bg-green-500 h-2 rounded-full transition-all"
                          style={{ width: `${(approvedCount / (transfer.requiredApprovals || 1)) * 100}%` }}
                        />
                      </div>
                      
                      {/* Approvers */}
                      <div className="flex flex-wrap gap-2">
                        {transfer.approvals.map(approval => {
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
                    </div>

                    {/* Actions */}
                    <div className="border-t pt-4 flex items-center justify-between">
                      {userApproval ? (
                        <div className="text-sm text-gray-500">
                          You have already {userApproval.decision} this transfer
                        </div>
                      ) : transfer.initiatorId === currentUser.id ? (
                        <div className="text-sm text-gray-500">
                          You cannot approve your own transfer
                        </div>
                      ) : (
                        <div className="text-sm text-gray-500">
                          Your decision is required
                        </div>
                      )}
                      
                      {canApprove(transfer) && (
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            onClick={() => approveTransfer(transfer.id, currentUser.id, 'rejected')}
                          >
                            <X className="w-4 h-4 mr-1" />
                            Reject
                          </Button>
                          <Button
                            className="bg-green-600 hover:bg-green-700 text-white"
                            onClick={() => approveTransfer(transfer.id, currentUser.id, 'approved')}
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

      {/* New Transfer Modal */}
      {showNewTransfer && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-lg bg-[#1e293b] rounded-xl shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-gray-700">
              <h2 className="text-xl font-semibold text-white">New Transfer</h2>
              <button 
                onClick={() => setShowNewTransfer(false)}
                className="text-gray-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Initiating as */}
              <div className="bg-[#334155] rounded-lg px-4 py-3">
                <span className="text-gray-400">Initiating as: </span>
                <span className="text-white font-medium">{currentUser.name}</span>
              </div>

              {/* Source Wallet & Asset */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-white mb-2 block">Source Wallet</label>
                  <div className="bg-[#334155] rounded-lg px-4 py-3 text-gray-400">
                    {currentVault.name}
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-white mb-2 block">Asset</label>
                  <Select value={asset} onValueChange={(v) => setAsset(v as AssetType)}>
                    <SelectTrigger className="w-full bg-[#475569] border-0 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-[#475569] border-gray-600">
                      <SelectItem value="BTC" className="text-white hover:bg-[#334155]">BTC</SelectItem>
                      <SelectItem value="ETH" className="text-white hover:bg-[#334155]">ETH</SelectItem>
                      <SelectItem value="USDC" className="text-white hover:bg-[#334155]">USDC</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Amount */}
              <div>
                <label className="text-sm font-medium text-white mb-2 block">Amount (USD)</label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Enter amount"
                  className="w-full bg-[#334155] border-0 rounded-lg px-4 py-3 text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              {/* Destination Type & Destination */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-white mb-2 block">Destination Type</label>
                  <Select value={destinationType} onValueChange={(v) => setDestinationType(v as DestinationType)}>
                    <SelectTrigger className="w-full bg-[#475569] border-0 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-[#475569] border-gray-600">
                      <SelectItem value="internal" className="text-white hover:bg-[#334155]">Internal Wallet</SelectItem>
                      <SelectItem value="external" className="text-white hover:bg-[#334155]">External Address</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium text-white mb-2 block">Destination</label>
                  {destinationType === 'internal' ? (
                    <Select value={destinationVaultId} onValueChange={setDestinationVaultId}>
                      <SelectTrigger className="w-full bg-[#475569] border-0 text-white">
                        <SelectValue placeholder="Select wallet" />
                      </SelectTrigger>
                      <SelectContent className="bg-[#475569] border-gray-600">
                        {otherVaults.map(vault => (
                          <SelectItem key={vault.id} value={vault.id} className="text-white hover:bg-[#334155]">
                            {vault.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <input
                      type="text"
                      value={destinationAddress}
                      onChange={(e) => setDestinationAddress(e.target.value)}
                      placeholder="0x..."
                      className="w-full bg-[#334155] border-0 rounded-lg px-4 py-3 text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  )}
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex justify-end gap-3 pt-4 border-t border-gray-700">
                <button
                  onClick={() => setShowNewTransfer(false)}
                  className="px-6 py-2 rounded-lg border border-gray-500 text-gray-300 hover:bg-gray-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateTransfer}
                  disabled={!amount || Number(amount) <= 0 || (destinationType === 'internal' && !destinationVaultId) || (destinationType === 'external' && !destinationAddress)}
                  className="px-6 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Initiate Transfer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

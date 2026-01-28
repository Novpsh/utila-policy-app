import { useApp } from '@/context/AppContext'
import { Shield, Clock, CheckCircle, Bell, ArrowRight, XCircle, Zap, Wallet } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export function Dashboard() {
  const { 
    currentVault, 
    currentUser,
    getPoliciesForVault, 
    transfers, 
    getPendingTransfers,
    getUserById,
    policies,
    allUserGroups,
    externalAddresses,
    allVaults
  } = useApp()
  const navigate = useNavigate()

  const vaultPolicies = getPoliciesForVault(currentVault.id)
  const activePolicy = vaultPolicies.find(p => p.isActive)
  const pendingTransfers = getPendingTransfers()
  const vaultTransfers = transfers.filter(t => t.sourceVaultId === currentVault.id)

  // Helper: Check if current user can approve a transfer
  const canApprove = (transfer: typeof pendingTransfers[0]) => {
    if (transfer.initiatorId === currentUser.id) return false
    if (transfer.approvals.some(a => a.userId === currentUser.id)) return false
    if (transfer.matchedRuleId) {
      for (const policy of policies) {
        const rule = policy.rules.find(r => r.id === transfer.matchedRuleId)
        if (rule && rule.approverGroupId) {
          const group = allUserGroups.find(g => g.id === rule.approverGroupId)
          if (group && !group.memberIds.includes(currentUser.id)) {
            return false
          }
        }
      }
    }
    return true
  }

  // Transfers requiring current user's action (only from current vault)
  const actionRequired = pendingTransfers.filter(t => 
    t.sourceVaultId === currentVault.id && canApprove(t)
  )

  // Recent activity (last 5 transfers for current vault)
  const recentActivity = [...vaultTransfers]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5)

  // Get destination display name
  const getDestinationLabel = (transfer: typeof vaultTransfers[0]) => {
    if (transfer.destinationType === 'internal' && transfer.destinationVaultId) {
      const destVault = allVaults.find(v => v.id === transfer.destinationVaultId)
      return destVault?.name || 'Internal'
    }
    if (transfer.destinationAddress) {
      const extAddr = externalAddresses.find(e => e.address === transfer.destinationAddress)
      return extAddr?.label || transfer.destinationAddress.slice(0, 10) + '...'
    }
    return 'External'
  }

  // Status icon helper
  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'approved': return <CheckCircle className="w-4 h-4 text-green-500" />
      case 'allowed': return <Zap className="w-4 h-4 text-green-500" />
      case 'rejected': return <XCircle className="w-4 h-4 text-red-500" />
      case 'denied': return <Zap className="w-4 h-4 text-red-500" />
      default: return <Clock className="w-4 h-4 text-yellow-500" />
    }
  }

  const stats = [
    {
      label: 'Active Rules',
      value: activePolicy?.rules.length || 0,
      icon: Shield,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50'
    },
    {
      label: 'Source Wallets',
      value: currentVault.wallets.length,
      icon: Wallet,
      color: 'text-purple-600',
      bgColor: 'bg-purple-50'
    },
    {
      label: 'Pending Transfers',
      value: pendingTransfers.length,
      icon: Clock,
      color: 'text-yellow-600',
      bgColor: 'bg-yellow-50'
    },
    {
      label: 'Completed',
      value: vaultTransfers.filter(t => t.status === 'approved' || t.status === 'allowed').length,
      icon: CheckCircle,
      color: 'text-green-600',
      bgColor: 'bg-green-50'
    }
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-[#1a2b4b]">Dashboard</h1>
        <p className="text-gray-500">
          Monitor your transaction policies and approvals
        </p>
      </div>

      {/* Action Required Section */}
      {actionRequired.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-3">
            <Bell className="w-5 h-5 text-amber-600" />
            <h2 className="font-semibold text-amber-800">Action Required</h2>
          </div>
          <p className="text-sm text-amber-700 mb-3">
            {actionRequired.length} transfer{actionRequired.length > 1 ? 's' : ''} need{actionRequired.length === 1 ? 's' : ''} your approval
          </p>
          <div className="space-y-2 mb-3">
            {actionRequired.slice(0, 3).map(transfer => (
              <div key={transfer.id} className="flex items-center justify-between text-sm bg-white rounded px-3 py-2">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-yellow-500" />
                  <span className="font-medium">${transfer.amount.toLocaleString()}</span>
                  <span className="text-gray-500">{transfer.asset}</span>
                  <span className="text-gray-400">→</span>
                  <span className="text-gray-600">{getDestinationLabel(transfer)}</span>
                </div>
                <span className="text-xs text-gray-500">
                  by {getUserById(transfer.initiatorId)?.name || 'Unknown'}
                </span>
              </div>
            ))}
          </div>
          <button
            onClick={() => navigate('/transfers')}
            className="flex items-center gap-1 text-sm text-amber-700 hover:text-amber-900 font-medium"
          >
            Review Transfers <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div 
            key={stat.label}
            className="bg-white border rounded-lg p-6"
          >
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 ${stat.bgColor} rounded-lg flex items-center justify-center`}>
                <stat.icon className={`w-6 h-6 ${stat.color}`} />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
                <p className="text-sm text-gray-500">{stat.label}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Info */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active Policy */}
        <div className="bg-white border rounded-lg p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Active Policy</h2>
          {activePolicy ? (
            <div>
              <p className="font-medium text-gray-900">{activePolicy.name}</p>
              <p className="text-sm text-gray-500 mb-3">{activePolicy.description}</p>
              <div className="flex items-center gap-4 text-sm text-gray-500">
                <span>{activePolicy.rules.length} rules</span>
                <span>•</span>
                <span>Updated {activePolicy.updatedAt.toLocaleDateString()}</span>
              </div>
            </div>
          ) : (
            <p className="text-gray-500">No active policy. All transfers will be denied.</p>
          )}
        </div>

        {/* Recent Activity */}
        <div className="bg-white border rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">Recent Activity</h2>
            <button
              onClick={() => navigate('/transfers')}
              className="text-sm text-blue-600 hover:text-blue-800 flex items-center gap-1"
            >
              View All <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {recentActivity.length > 0 ? (
            <div className="space-y-2">
              {recentActivity.map(transfer => (
                <div key={transfer.id} className="flex items-center justify-between py-2 border-b last:border-b-0">
                  <div className="flex items-center gap-3">
                    {getStatusIcon(transfer.status)}
                    <div>
                      <span className="text-sm font-medium text-gray-900">
                        {getUserById(transfer.initiatorId)?.name || 'Unknown'}
                      </span>
                      <span className="text-xs text-gray-500 ml-2">
                        ${transfer.amount.toLocaleString()} {transfer.asset}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-gray-500">{getDestinationLabel(transfer)}</span>
                    <div className={`text-xs font-medium ${
                      transfer.status === 'approved' || transfer.status === 'allowed' ? 'text-green-600' :
                      transfer.status === 'rejected' || transfer.status === 'denied' ? 'text-red-600' :
                      'text-yellow-600'
                    }`}>
                      {transfer.status === 'allowed' ? 'Auto-Approved' :
                       transfer.status === 'denied' ? 'Auto-Denied' :
                       transfer.status === 'pending_approval' ? 'Pending' :
                       transfer.status.charAt(0).toUpperCase() + transfer.status.slice(1)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">No recent transfers</p>
          )}
        </div>
      </div>
    </div>
  )
}

import { useApp } from '@/context/AppContext'
import { Shield, ArrowRight, Clock, CheckCircle } from 'lucide-react'

export function Dashboard() {
  const { currentVault, currentUser, getPoliciesForVault, transfers, getPendingTransfers } = useApp()

  const policies = getPoliciesForVault(currentVault.id)
  const activePolicy = policies.find(p => p.isActive)
  const pendingTransfers = getPendingTransfers()
  const vaultTransfers = transfers.filter(t => t.sourceVaultId === currentVault.id)

  const stats = [
    {
      label: 'Active Rules',
      value: activePolicy?.rules.length || 0,
      icon: Shield,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50'
    },
    {
      label: 'Pending Approvals',
      value: pendingTransfers.length,
      icon: Clock,
      color: 'text-yellow-600',
      bgColor: 'bg-yellow-50'
    },
    {
      label: 'Total Transfers',
      value: vaultTransfers.length,
      icon: ArrowRight,
      color: 'text-gray-600',
      bgColor: 'bg-gray-50'
    },
    {
      label: 'Approved Today',
      value: vaultTransfers.filter(t => t.status === 'approved').length,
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
          Welcome back, {currentUser.name}. Here's an overview of {currentVault.name}.
        </p>
      </div>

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

        {/* Vault Info */}
        <div className="bg-white border rounded-lg p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Vault Balance</h2>
          <div className="space-y-3">
            {Object.entries(currentVault.balance).map(([asset, amount]) => (
              <div key={asset} className="flex items-center justify-between">
                <span className="text-gray-600">{asset}</span>
                <span className="font-medium text-gray-900">
                  {typeof amount === 'number' ? amount.toLocaleString() : amount}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

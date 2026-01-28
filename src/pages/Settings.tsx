import { useState } from 'react'
import { useApp } from '@/context/AppContext'
import { Button } from '@/components/ui/button'
import { Plus, Users, Trash2, UserPlus, X, Wallet, Globe, Edit2, Building2 } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { AssetType } from '@/types'

type SettingsTab = 'wallets' | 'destinations' | 'groups'

export function Settings() {
  const { 
    currentVault, allVaults,
    groups, allUsers, getUserById, createGroup, updateGroup, deleteGroup, addMemberToGroup, removeMemberFromGroup,
    externalAddresses, addExternalAddress, updateExternalAddress, deleteExternalAddress
  } = useApp()
  
  // Tab state
  const [activeTab, setActiveTab] = useState<SettingsTab>('wallets')
  
  // Groups state
  const [isCreatingGroup, setIsCreatingGroup] = useState(false)
  const [newGroupName, setNewGroupName] = useState('')
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null)
  const [addingMemberToGroup, setAddingMemberToGroup] = useState<string | null>(null)
  
  // External address state
  const [isAddingAddress, setIsAddingAddress] = useState(false)
  const [newAddressLabel, setNewAddressLabel] = useState('')
  const [newAddressValue, setNewAddressValue] = useState('')
  const [newAddressNetwork, setNewAddressNetwork] = useState<AssetType>('ETH')
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null)
  
  // Other vaults (for internal destinations)
  const otherVaults = allVaults.filter(v => v.id !== currentVault.id)

  const handleCreateGroup = () => {
    if (!newGroupName.trim()) return
    createGroup(newGroupName.trim(), [])
    setNewGroupName('')
    setIsCreatingGroup(false)
  }

  const handleDeleteGroup = (groupId: string) => {
    if (confirm('Are you sure you want to delete this group?')) {
      deleteGroup(groupId)
    }
  }

  const handleAddMember = (groupId: string, userId: string) => {
    addMemberToGroup(groupId, userId)
    setAddingMemberToGroup(null)
  }

  const getAvailableMembers = (groupId: string) => {
    const group = groups.find(g => g.id === groupId)
    if (!group) return allUsers
    return allUsers.filter(u => !group.memberIds.includes(u.id))
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-[#1a2b4b]">{currentVault.name} Settings</h1>
        <p className="text-gray-500">Manage wallets, destinations, and approver groups for this vault</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b">
        <button
          onClick={() => setActiveTab('wallets')}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'wallets'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4" />
            Source Wallets ({currentVault.wallets.length})
          </div>
        </button>
        <button
          onClick={() => setActiveTab('destinations')}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'destinations'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4" />
            Destinations ({otherVaults.length + externalAddresses.length})
          </div>
        </button>
        <button
          onClick={() => setActiveTab('groups')}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'groups'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4" />
            Approver Groups ({groups.length})
          </div>
        </button>
      </div>

      {/* Wallets Tab */}
      {activeTab === 'wallets' && (
        <div className="bg-white border rounded-lg overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b bg-gray-50">
            <div className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-gray-600" />
              <h2 className="text-lg font-semibold text-gray-900">{currentVault.name} Wallets</h2>
            </div>
          </div>
          <div className="p-6">
            <p className="text-sm text-gray-500 mb-4">
              These are the source wallets for transfers from {currentVault.name}. When creating a transfer, you'll select one of these wallets.
            </p>
            <div className="space-y-3">
              {currentVault.wallets.map(wallet => (
                <div key={wallet.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                      <Wallet className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <div className="font-medium text-gray-900">{wallet.label}</div>
                      <div className="text-xs text-gray-500 font-mono">{wallet.address.slice(0, 12)}...{wallet.address.slice(-8)}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Destinations Tab */}
      {activeTab === 'destinations' && (
        <div className="bg-white border rounded-lg overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b bg-gray-50">
            <div className="flex items-center gap-2">
              <Globe className="w-5 h-5 text-gray-600" />
              <h2 className="text-lg font-semibold text-gray-900">Destination Whitelist</h2>
            </div>
          </div>
          <div className="p-6 space-y-6">
            {/* Internal Destinations */}
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-3 flex items-center gap-2">
                <Building2 className="w-4 h-4" />
                Internal Addresses ({otherVaults.reduce((sum, v) => sum + v.wallets.length, 0)})
              </h3>
              <p className="text-sm text-gray-500 mb-3">
                Wallets in other vaults. Transfers to these addresses stay within the platform.
              </p>
              <div className="space-y-4">
                {otherVaults.map(vault => (
                  <div key={vault.id}>
                    <div className="text-xs font-medium text-gray-500 mb-2">{vault.name}</div>
                    <div className="space-y-2">
                      {vault.wallets.map(wallet => (
                        <div key={wallet.id} className="flex items-center justify-between p-3 bg-green-50 rounded-lg border border-green-200">
                          <div className="flex items-center gap-3">
                            <Wallet className="w-5 h-5 text-green-600" />
                            <div>
                              <span className="font-medium text-gray-900">{wallet.label}</span>
                              <div className="text-xs text-gray-500 font-mono">{wallet.address.slice(0, 10)}...{wallet.address.slice(-6)}</div>
                            </div>
                          </div>
                          <span className="text-xs px-2 py-1 bg-green-100 text-green-700 rounded-full">Internal</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* External Addresses */}
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-3 flex items-center gap-2">
                <Globe className="w-4 h-4" />
                External Addresses ({externalAddresses.length})
              </h3>
              <p className="text-sm text-gray-500 mb-3">
                Whitelisted external addresses for transfers outside the platform.
              </p>
              
              {/* Add External Address Form */}
              {isAddingAddress ? (
                <div className="p-4 bg-gray-50 rounded-lg border space-y-3 mb-4">
                  <h4 className="text-sm font-medium text-gray-700">Add External Address</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={newAddressLabel}
                      onChange={(e) => setNewAddressLabel(e.target.value)}
                      placeholder="Label (e.g., Coinbase Wallet)"
                      className="px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      autoFocus
                    />
                    <Select value={newAddressNetwork} onValueChange={(v) => setNewAddressNetwork(v as AssetType)}>
                      <SelectTrigger className="bg-white">
                        <SelectValue placeholder="Network" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ETH">Ethereum (ETH)</SelectItem>
                        <SelectItem value="BTC">Bitcoin (BTC)</SelectItem>
                        <SelectItem value="USDC">USDC</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <input
                    type="text"
                    value={newAddressValue}
                    onChange={(e) => setNewAddressValue(e.target.value)}
                    placeholder="Address (e.g., 0x742d35Cc6634C0532925a3b844Bc9e7595f8F8A3)"
                    className="w-full px-3 py-2 border rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <div className="flex justify-end gap-2">
                    <Button 
                      onClick={() => {
                        setIsAddingAddress(false)
                        setNewAddressLabel('')
                        setNewAddressValue('')
                      }} 
                      variant="outline" 
                      size="sm"
                    >
                      Cancel
                    </Button>
                    <Button 
                      onClick={() => {
                        if (newAddressLabel.trim() && newAddressValue.trim()) {
                          addExternalAddress({
                            label: newAddressLabel.trim(),
                            address: newAddressValue.trim(),
                            network: newAddressNetwork
                          })
                          setNewAddressLabel('')
                          setNewAddressValue('')
                          setIsAddingAddress(false)
                        }
                      }}
                      size="sm" 
                      className="bg-blue-600 hover:bg-blue-700"
                      disabled={!newAddressLabel.trim() || !newAddressValue.trim()}
                    >
                      Add Address
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  onClick={() => setIsAddingAddress(true)}
                  className="w-full bg-[#1a2b4b] hover:bg-[#243a5e] text-white mb-4"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add External Address
                </Button>
              )}

              {/* External Addresses List */}
              {externalAddresses.length === 0 ? (
                <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg">
                  <Globe className="w-10 h-10 mx-auto mb-3 text-gray-300" />
                  <p className="text-sm">No external addresses whitelisted</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {externalAddresses.map(addr => (
                    <div key={addr.id} className="flex items-center justify-between p-3 bg-purple-50 rounded-lg border border-purple-200 group">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <Globe className="w-5 h-5 text-purple-600 flex-shrink-0" />
                        <div className="min-w-0 flex-1">
                          {editingAddressId === addr.id ? (
                            <input
                              type="text"
                              defaultValue={addr.label}
                              onBlur={(e) => {
                                updateExternalAddress(addr.id, { label: e.target.value })
                                setEditingAddressId(null)
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  updateExternalAddress(addr.id, { label: e.currentTarget.value })
                                  setEditingAddressId(null)
                                }
                              }}
                              className="px-2 py-1 border rounded text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                              autoFocus
                            />
                          ) : (
                            <div className="font-medium text-gray-900">{addr.label}</div>
                          )}
                          <div className="text-xs text-gray-500 font-mono truncate">{addr.address}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {addr.network && (
                          <span className="text-xs px-2 py-1 bg-purple-100 text-purple-700 rounded-full">
                            {addr.network}
                          </span>
                        )}
                        <button
                          onClick={() => setEditingAddressId(addr.id)}
                          className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded opacity-0 group-hover:opacity-100 transition-all"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm('Remove this address from whitelist?')) {
                              deleteExternalAddress(addr.id)
                            }
                          }}
                          className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded opacity-0 group-hover:opacity-100 transition-all"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Groups Tab */}
      {activeTab === 'groups' && (
        <div className="bg-white border rounded-lg overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b bg-gray-50">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-gray-600" />
              <h2 className="text-lg font-semibold text-gray-900">Approver Groups</h2>
            </div>
            <Button
              onClick={() => setIsCreatingGroup(true)}
              className="bg-[#1a2b4b] hover:bg-[#243a5e] text-white"
              size="sm"
            >
              <Plus className="w-4 h-4 mr-2" />
              New Group
            </Button>
          </div>

        <div className="p-6">
          {/* Create Group Form */}
          {isCreatingGroup && (
            <div className="mb-6 p-4 bg-gray-50 rounded-lg border">
              <h3 className="text-sm font-medium text-gray-700 mb-3">Create New Group</h3>
              <div className="flex items-center gap-3">
                <input
                  type="text"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="Group name (e.g., Finance Team)"
                  className="flex-1 px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  autoFocus
                />
                <Button onClick={handleCreateGroup} size="sm" className="bg-blue-600 hover:bg-blue-700">
                  Create
                </Button>
                <Button onClick={() => setIsCreatingGroup(false)} variant="outline" size="sm">
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {/* Groups List */}
          {groups.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <Users className="w-12 h-12 mx-auto mb-4 text-gray-300" />
              <p>No groups defined yet</p>
              <p className="text-sm">Create a group to manage team approvals</p>
            </div>
          ) : (
            <div className="space-y-4">
              {groups.map(group => (
                <div key={group.id} className="border rounded-lg overflow-hidden">
                  {/* Group Header */}
                  <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-b">
                    <div className="flex items-center gap-3">
                      {editingGroupId === group.id ? (
                        <input
                          type="text"
                          value={group.name}
                          onChange={(e) => updateGroup(group.id, { name: e.target.value })}
                          onBlur={() => setEditingGroupId(null)}
                          className="px-2 py-1 border rounded text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                          autoFocus
                        />
                      ) : (
                        <span 
                          className="font-medium text-gray-900 cursor-pointer hover:text-blue-600"
                          onClick={() => setEditingGroupId(group.id)}
                        >
                          {group.name}
                        </span>
                      )}
                      <span className="text-sm text-gray-500">
                        ({group.memberIds.length} member{group.memberIds.length !== 1 ? 's' : ''})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setAddingMemberToGroup(addingMemberToGroup === group.id ? null : group.id)}
                        className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                        title="Add member"
                      >
                        <UserPlus className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteGroup(group.id)}
                        className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                        title="Delete group"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Add Member Dropdown */}
                  {addingMemberToGroup === group.id && (
                    <div className="px-4 py-3 bg-blue-50 border-b">
                      <div className="flex items-center gap-3">
                        <span className="text-sm text-gray-600">Add member:</span>
                        <Select onValueChange={(userId) => handleAddMember(group.id, userId)}>
                          <SelectTrigger className="w-[200px] bg-white">
                            <SelectValue placeholder="Select user" />
                          </SelectTrigger>
                          <SelectContent>
                            {getAvailableMembers(group.id).length === 0 ? (
                              <div className="px-3 py-2 text-sm text-gray-500">All users are members</div>
                            ) : (
                              getAvailableMembers(group.id).map(user => (
                                <SelectItem key={user.id} value={user.id}>
                                  {user.name}
                                </SelectItem>
                              ))
                            )}
                          </SelectContent>
                        </Select>
                        <button
                          onClick={() => setAddingMemberToGroup(null)}
                          className="p-1 text-gray-500 hover:text-gray-700"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Members List */}
                  <div className="px-4 py-3">
                    {group.memberIds.length === 0 ? (
                      <p className="text-sm text-gray-500 italic">No members yet. Click + to add members.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {group.memberIds.map(memberId => {
                          const user = getUserById(memberId)
                          if (!user) return null
                          return (
                            <div 
                              key={memberId}
                              className="flex items-center gap-2 px-3 py-1.5 bg-gray-100 rounded-full text-sm"
                            >
                              <span className="text-gray-700">{user.name}</span>
                              <button
                                onClick={() => removeMemberFromGroup(group.id, memberId)}
                                className="text-gray-400 hover:text-red-500 transition-colors"
                                title="Remove member"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  )
}

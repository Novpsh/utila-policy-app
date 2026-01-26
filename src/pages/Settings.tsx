import { useState } from 'react'
import { useApp } from '@/context/AppContext'
import { Button } from '@/components/ui/button'
import { Plus, Users, Trash2, UserPlus, X } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export function Settings() {
  const { groups, allUsers, getUserById, createGroup, updateGroup, deleteGroup, addMemberToGroup, removeMemberFromGroup } = useApp()
  const [isCreatingGroup, setIsCreatingGroup] = useState(false)
  const [newGroupName, setNewGroupName] = useState('')
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null)
  const [addingMemberToGroup, setAddingMemberToGroup] = useState<string | null>(null)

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
        <h1 className="text-2xl font-bold text-[#1a2b4b]">Settings</h1>
        <p className="text-gray-500">Manage teams, groups, and system configuration</p>
      </div>

      {/* Teams & Groups Section */}
      <div className="bg-white border rounded-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b bg-gray-50">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-gray-600" />
            <h2 className="text-lg font-semibold text-gray-900">Teams & Groups</h2>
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
    </div>
  )
}

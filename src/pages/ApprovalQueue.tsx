import { useApp } from '@/context/AppContext'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Check, X, Clock, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { formatAmount } from '@/utils/policyEngine'
import { assetInfo } from '@/data/mockData'

export function ApprovalQueue() {
  const { 
    currentUser, 
    getPendingTransfers, 
    approveTransfer, 
    getUserById, 
    getVaultById,
    policies
  } = useApp()

  const pendingTransfers = getPendingTransfers()

  // Check if current user can approve (not the initiator)
  const canApprove = (transfer: typeof pendingTransfers[0]) => {
    // Cannot approve own transfer
    if (transfer.initiatorId === currentUser.id) return false
    // Check if already approved
    if (transfer.approvals.some(a => a.userId === currentUser.id)) return false
    return true
  }

  // Get rule name that triggered escalation
  const getRuleName = (ruleId: string | undefined) => {
    if (!ruleId) return 'Unknown Rule'
    for (const policy of policies) {
      const rule = policy.rules.find(r => r.id === ruleId)
      if (rule) return rule.name
    }
    return 'Unknown Rule'
  }

  if (pendingTransfers.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4">
          <CheckCircle2 className="w-8 h-8 text-muted-foreground" />
        </div>
        <h2 className="text-xl font-semibold mb-2">No Pending Approvals</h2>
        <p className="text-muted-foreground text-center max-w-md">
          All caught up! There are no transfers waiting for approval.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Pending Approvals</h1>
        <p className="text-muted-foreground">
          Review and approve escalated transfer requests
        </p>
      </div>

      <div className="space-y-4">
        {pendingTransfers.map(transfer => {
          const initiator = getUserById(transfer.initiatorId)
          const sourceVault = getVaultById(transfer.sourceVaultId)
          const destVault = transfer.destinationVaultId ? getVaultById(transfer.destinationVaultId) : null
          const asset = assetInfo[transfer.asset]
          const approvedCount = transfer.approvals.filter(a => a.decision === 'approved').length
          const userApproval = transfer.approvals.find(a => a.userId === currentUser.id)

          return (
            <Card key={transfer.id}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-warning/10 rounded-full flex items-center justify-center">
                      <AlertTriangle className="w-5 h-5 text-[hsl(var(--warning))]" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">
                        {asset.icon} {formatAmount(transfer.amount)} {transfer.asset}
                      </CardTitle>
                      <CardDescription>
                        Initiated by <strong>{initiator?.name || 'Unknown'}</strong>
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant="warning" className="gap-1">
                    <Clock className="w-3 h-3" />
                    Pending
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Transfer Details */}
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">From:</span>
                    <p className="font-medium">{sourceVault?.name || 'Unknown Vault'}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">To:</span>
                    <div className="font-medium flex items-center gap-2">
                      {destVault?.name || transfer.destinationAddress || 'External Address'}
                      {transfer.destinationType === 'external' && (
                        <Badge variant="outline" className="text-xs">External</Badge>
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Matched Rule:</span>
                    <p className="font-medium">{getRuleName(transfer.matchedRuleId)}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Required:</span>
                    <p className="font-medium">{transfer.requiredApprovals} approvals</p>
                  </div>
                </div>

                {/* Approval Progress */}
                <div className="border-t pt-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">Approval Progress</span>
                    <span className="text-sm text-muted-foreground">
                      {approvedCount} of {transfer.requiredApprovals} required
                    </span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-2 mb-3">
                    <div 
                      className="bg-[hsl(var(--success))] h-2 rounded-full transition-all"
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
                          variant={approval.decision === 'approved' ? 'success' : 'destructive'}
                          className="gap-1"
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
                    <div className="text-sm text-muted-foreground">
                      You have already {userApproval.decision} this transfer
                    </div>
                  ) : transfer.initiatorId === currentUser.id ? (
                    <div className="text-sm text-muted-foreground">
                      You cannot approve your own transfer
                    </div>
                  ) : (
                    <div className="text-sm text-muted-foreground">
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
                        variant="success"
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
        })}
      </div>
    </div>
  )
}

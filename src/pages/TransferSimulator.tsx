import { useState } from 'react'
import { useApp } from '@/context/AppContext'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FlaskConical, Check, X, AlertTriangle, ArrowRight, Play } from 'lucide-react'
import { evaluateTransfer, formatAmount, formatCondition } from '@/utils/policyEngine'
import { users, vaults, userGroups } from '@/data/mockData'
import type { AssetType, DestinationType, EvaluationResult } from '@/types'

export function TransferSimulator() {
  const { currentVault, getPoliciesForVault, externalAddresses } = useApp()
  
  const [initiatorId, setInitiatorId] = useState(users[0].id)
  const [destinationId, setDestinationId] = useState<string>('') // vault ID or external address ID
  const [customExternalAddress, setCustomExternalAddress] = useState('0x1234...abcd')
  const [useCustomAddress, setUseCustomAddress] = useState(false)
  const [amount, setAmount] = useState(100000)
  const [asset, setAsset] = useState<AssetType>('BTC')
  const [result, setResult] = useState<EvaluationResult | null>(null)
  
  // Determine destination type from selection
  const isInternalDestination = vaults.some(v => v.id === destinationId)
  const selectedExternalAddr = externalAddresses.find(a => a.id === destinationId)

  const policies = getPoliciesForVault(currentVault.id)
  const activePolicy = policies.find(p => p.isActive)

  const runSimulation = () => {
    // Determine destination type and values based on selection
    let destinationType: DestinationType = 'external'
    let destinationVaultId: string | undefined
    let destinationAddress: string | undefined
    
    if (useCustomAddress) {
      destinationType = 'external'
      destinationAddress = customExternalAddress
    } else if (isInternalDestination) {
      destinationType = 'internal'
      destinationVaultId = destinationId
    } else if (selectedExternalAddr) {
      destinationType = 'external'
      destinationAddress = selectedExternalAddr.address
    }
    
    const transfer = {
      initiatorId,
      sourceVaultId: currentVault.id,
      destinationType,
      destinationVaultId,
      destinationAddress,
      amount,
      asset
    }
    
    const evalResult = evaluateTransfer(transfer, activePolicy || null, externalAddresses)
    setResult(evalResult)
  }

  const getResultDisplay = () => {
    if (!result) return null

    const actionStyles = {
      allow: { 
        bg: 'bg-[hsl(var(--success))]/10', 
        border: 'border-[hsl(var(--success))]/30',
        icon: Check,
        iconColor: 'text-[hsl(var(--success))]',
        title: 'Transfer Allowed',
        badgeVariant: 'success' as const
      },
      deny: { 
        bg: 'bg-destructive/10', 
        border: 'border-destructive/30',
        icon: X,
        iconColor: 'text-destructive',
        title: 'Transfer Denied',
        badgeVariant: 'destructive' as const
      },
      escalate: { 
        bg: 'bg-[hsl(var(--warning))]/10', 
        border: 'border-[hsl(var(--warning))]/30',
        icon: AlertTriangle,
        iconColor: 'text-[hsl(var(--warning))]',
        title: 'Escalation Required',
        badgeVariant: 'warning' as const
      }
    }

    const style = actionStyles[result.action]
    const Icon = style.icon

    return (
      <Card className={`${style.bg} ${style.border} border-2`}>
        <CardContent className="pt-6">
          <div className="flex items-start gap-4">
            <div className={`w-12 h-12 rounded-full ${style.bg} flex items-center justify-center`}>
              <Icon className={`w-6 h-6 ${style.iconColor}`} />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <h3 className="text-lg font-semibold">{style.title}</h3>
                <Badge variant={style.badgeVariant}>{result.action.toUpperCase()}</Badge>
              </div>
              <p className="text-muted-foreground mb-4">{result.message}</p>
              
              {result.matchedRule && (
                <div className="p-4 bg-background rounded-lg border">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-sm font-medium">Matched Rule:</span>
                    <span className="font-semibold">{result.matchedRule.name}</span>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {result.matchedRule.conditions.length === 0 ? (
                      <span>No conditions (catches all transfers)</span>
                    ) : (
                      <div className="space-y-1">
                        {result.matchedRule.conditions.map((c, i) => (
                          <div key={c.id} className="flex items-center gap-2">
                            {i > 0 && <Badge variant="outline" className="text-xs">AND</Badge>}
                            <span>{formatCondition(c)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  
                  {result.action === 'escalate' && result.matchedRule.approverGroupId && (
                    <div className="mt-3 pt-3 border-t">
                      <span className="text-sm">
                        Requires <strong>{result.matchedRule.approvalThreshold}</strong> approval(s) from{' '}
                        <strong>
                          {userGroups.find(g => g.id === result.matchedRule?.approverGroupId)?.name || 'approvers'}
                        </strong>
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Transfer Simulator</h1>
        <p className="text-muted-foreground">
          Test how a hypothetical transfer would be evaluated against the current policy for{' '}
          <strong>{currentVault.name}</strong>
        </p>
      </div>

      {!activePolicy && (
        <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 flex items-start gap-3">
          <X className="w-5 h-5 text-destructive mt-0.5" />
          <div>
            <p className="font-medium text-destructive">No Active Policy</p>
            <p className="text-sm text-muted-foreground">
              Without an active policy, all simulated transfers will be denied.
            </p>
          </div>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {/* Input Form */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FlaskConical className="w-5 h-5" />
              Simulation Parameters
            </CardTitle>
            <CardDescription>
              Configure a hypothetical transfer to test
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Initiator */}
            <div>
              <label className="text-sm font-medium mb-2 block">Initiator</label>
              <Select value={initiatorId} onValueChange={setInitiatorId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {users.map(user => (
                    <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Source (current vault) */}
            <div>
              <label className="text-sm font-medium mb-2 block">Source Vault</label>
              <Input value={currentVault.name} disabled />
              <p className="text-xs text-muted-foreground mt-1">
                Switch vaults in the header to test different sources
              </p>
            </div>

            {/* Destination */}
            <div>
              <label className="text-sm font-medium mb-2 block">Destination</label>
              <Select value={destinationId} onValueChange={(v) => {
                setDestinationId(v)
                if (v !== 'custom') setUseCustomAddress(false)
              }}>
                <SelectTrigger>
                  <SelectValue placeholder="Select destination" />
                </SelectTrigger>
                <SelectContent>
                  <div className="px-2 py-1.5 text-xs text-muted-foreground font-medium">Internal Wallets</div>
                  {vaults.filter(v => v.id !== currentVault.id).map(vault => (
                    <SelectItem key={vault.id} value={vault.id}>🏦 {vault.name}</SelectItem>
                  ))}
                  <div className="px-2 py-1.5 text-xs text-muted-foreground font-medium border-t mt-1 pt-1">External Addresses (Whitelisted)</div>
                  {externalAddresses.map(addr => (
                    <SelectItem key={addr.id} value={addr.id}>🌐 {addr.label}</SelectItem>
                  ))}
                  <div className="px-2 py-1.5 text-xs text-muted-foreground font-medium border-t mt-1 pt-1">Other</div>
                  <SelectItem value="custom">✏️ Custom External Address</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Custom External Address */}
            {destinationId === 'custom' && (
              <div>
                <label className="text-sm font-medium mb-2 block">Custom Address</label>
                <Input 
                  value={customExternalAddress} 
                  onChange={(e) => {
                    setCustomExternalAddress(e.target.value)
                    setUseCustomAddress(true)
                  }}
                  placeholder="0x..."
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Enter any external blockchain address
                </p>
              </div>
            )}

            {/* Amount */}
            <div>
              <label className="text-sm font-medium mb-2 block">Amount (USD)</label>
              <Input 
                type="number"
                value={amount} 
                onChange={(e) => setAmount(Number(e.target.value))}
                min={0}
              />
              <p className="text-xs text-muted-foreground mt-1">
                {formatAmount(amount)}
              </p>
            </div>

            {/* Asset */}
            <div>
              <label className="text-sm font-medium mb-2 block">Asset</label>
              <Select value={asset} onValueChange={(v) => setAsset(v as AssetType)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="BTC">Bitcoin (BTC)</SelectItem>
                  <SelectItem value="ETH">Ethereum (ETH)</SelectItem>
                  <SelectItem value="USDC">USD Coin (USDC)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button className="w-full" onClick={runSimulation}>
              <Play className="w-4 h-4 mr-2" />
              Run Simulation
            </Button>
          </CardContent>
        </Card>

        {/* Result */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <ArrowRight className="w-5 h-5" />
            <span className="text-sm font-medium">Evaluation Result</span>
          </div>
          
          {result ? (
            getResultDisplay()
          ) : (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <FlaskConical className="w-12 h-12 text-muted-foreground/30 mb-4" />
                <p className="text-muted-foreground text-center">
                  Configure the transfer parameters and click "Run Simulation" to see how the policy would handle it.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

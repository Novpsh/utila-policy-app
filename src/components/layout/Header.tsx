import { useApp } from '@/context/AppContext'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { LayoutDashboard, FileText, ArrowLeftRight, Vault, User, Settings } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { cn } from '@/lib/utils'

export function Header() {
  const { currentUser, currentVault, setCurrentUser, setCurrentVault, allUsers, allVaults, getPendingTransfers } = useApp()
  const location = useLocation()
  const pendingCount = getPendingTransfers().length

  const navItems = [
    { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/', label: 'Policy Rules', icon: FileText },
    { path: '/transfers', label: 'Transfers', icon: ArrowLeftRight, badge: pendingCount },
    { path: '/settings', label: 'Settings', icon: Settings },
  ]

  return (
    <header className="border-b bg-white sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-[#FF6B35] rounded-full flex items-center justify-center">
              <span className="text-white font-bold text-sm">U</span>
            </div>
            <span className="font-bold text-xl text-[#1a2b4b]">Utila</span>
          </div>

          {/* Navigation */}
          <nav className="flex items-center gap-1">
            {navItems.map(item => (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors",
                  location.pathname === item.path
                    ? "bg-[#1a56db] text-white"
                    : "text-[#4b5563] hover:bg-gray-100"
                )}
              >
                <item.icon className="w-4 h-4" />
                {item.label}
                {item.badge ? (
                  <span className="ml-1 bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            ))}
          </nav>

          {/* Switchers */}
          <div className="flex items-center gap-3">
            {/* Vault Switcher */}
            <div className="flex items-center gap-2">
              <Vault className="w-4 h-4 text-muted-foreground" />
              <Select value={currentVault.id} onValueChange={(id) => {
                const vault = allVaults.find(v => v.id === id)
                if (vault) setCurrentVault(vault)
              }}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {allVaults.map(vault => (
                    <SelectItem key={vault.id} value={vault.id}>
                      {vault.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* User Switcher */}
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-muted-foreground" />
              <Select value={currentUser.id} onValueChange={(id) => {
                const user = allUsers.find(u => u.id === id)
                if (user) setCurrentUser(user)
              }}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {allUsers.map(user => (
                    <SelectItem key={user.id} value={user.id}>
                      {user.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}

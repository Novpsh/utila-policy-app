# Utila Transaction Policy System

A prototype demonstrating a transaction policy system that lets customers define rules governing crypto transfers from their vaults.

## Features

- **Policy Dashboard**: Create, manage, and toggle policies per vault
- **Visual Rule Builder**: Define conditions and actions without code
- **Priority Ordering**: Rules evaluated in priority order (first-match-wins)
- **Transfer Simulator**: Test hypothetical transfers against policies
- **Approval Queue**: Review and approve escalated transfers
- **Multi-User Demo**: Switch between users to see different perspectives
- **Multi-Vault Support**: Each vault has its own policies

## Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Open http://localhost:5173
```

## Demo Scenarios

1. **View existing policy**: Click on "Standard Governance" to see its rules
2. **Test the simulator**: Go to Simulate, configure a transfer, click "Run Simulation"
3. **Approve a transfer**: Go to Approvals, switch user to Elena Bernat, approve the pending transfer
4. **Switch vaults**: Use the vault dropdown to see different policies per vault
5. **Create a rule**: In a policy, click "Add Rule" to create new rules

## Tech Stack

- React 19 + TypeScript
- Vite
- Tailwind CSS
- Radix UI (accessible primitives)
- Lucide React (icons)
- React Router

## Project Structure

```
src/
├── types/          # TypeScript type definitions
├── data/           # Mock data for demo
├── context/        # React context for state management
├── utils/          # Policy evaluation engine
├── components/
│   ├── ui/         # Reusable UI components
│   ├── layout/     # Header, Layout
│   └── rules/      # Rule editor components
└── pages/          # Main page components
```

## Key Design Decisions

- **First-match-wins**: Rules evaluated in priority order, first match determines outcome
- **Default deny**: No rule match = transfer denied (fail-secure)
- **M-of-N approvals**: Escalated transfers require quorum approval
- **Self-exclusion**: Initiator cannot approve their own transfer

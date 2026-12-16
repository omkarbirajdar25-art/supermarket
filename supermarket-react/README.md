# SuperMart Inventory

A React and Vite single-page frontend for supermarket inventory. See [deployment.md](./deployment.md) for the project audit, local setup, backend contract, and Vercel deployment steps.

## Quick start (PowerShell)

```powershell
cd .\supermarket-react
Copy-Item .env.example .env.local
npm.cmd ci
npm.cmd start
```

Open the local URL printed by Vite. Backend mode is selected by default; start the Django API from the sibling `backend/` folder and use the API URL in `.env.local`. Set `VITE_ENABLE_SEED_DATA=true` only when you want a browser-only demo. For Vercel, configure a public HTTPS Django API URL; `localhost` only works on your own computer.

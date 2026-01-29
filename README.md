# Sodium.cash - Crypto Payment Links

Send cryptocurrency with just a username.

## Deploy to Vercel

### 1. Push to GitHub
Push the `webapp` folder to a GitHub repository.

### 2. Import to Vercel
1. Go to [vercel.com](https://vercel.com)
2. Click "New Project"
3. Import your GitHub repo
4. Set the root directory to `webapp` (if you pushed the whole workspace)

### 3. Add Environment Variables
In Vercel project settings, add:
- `SUPABASE_URL` = `https://ufookykyaroaegdwivog.supabase.co`
- `SUPABASE_ANON_KEY` = your Supabase anon key

### 4. Deploy
Vercel will automatically build and deploy. The API routes in `/api` will become serverless functions.

### 5. Custom Domain
In Vercel project settings → Domains, add `sodium.cash`

## Local Development

```bash
bun install
bun run dev
```

For local development with the backend:
```bash
# Set in .env
VITE_BACKEND_URL=http://localhost:3000
```

## Project Structure

```
webapp/
├── api/                    # Vercel serverless functions
│   └── profiles/
│       ├── check/[username].ts
│       ├── claim.ts
│       └── [username].ts
├── src/
│   ├── components/         # React components
│   ├── pages/              # Page components
│   └── lib/                # Utilities and API client
├── vercel.json             # Vercel routing config
└── package.json
```

## Tech Stack
- React + Vite + TypeScript
- TailwindCSS + shadcn/ui
- Supabase (database)
- Vercel (hosting + serverless)
- wagmi (wallet connection)

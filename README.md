# Jawab Aya?

A private job application tracker for students and graduates in Pakistan.

**Live site:** https://jawab-aya.vercel.app

**Status:** in progress. The frontend, backend and Supabase are connected and online. Features come next.

**Tools:** React, TypeScript, Vite, Node, Express, Supabase (PostgreSQL), Vercel.

## Folders

```
app/
  backend/
    src/
      config/       settings
      middleware/   error handling
      routes/       API addresses
      services/     calls to Supabase
      app.ts        the Express app
      server.ts     starts the app on your computer
    tests/
  frontend/
    public/
    src/
      api/          requests to the backend
      components/   shared parts
      pages/        one file for each page
      styles/       colours and basic styles
```

## Run it on your computer

You need Node 22.12 or newer and a free Supabase project.

In `app/backend`, copy `.env.example` to `.env` and fill in your project address and publishable key. Then use two terminals.

Backend:

```
cd app/backend
npm install
npm run dev
```

Frontend:

```
cd app/frontend
npm install
npm run dev
```

Then open http://localhost:5173.

## Checks

- `app/backend`: `npm test` and `npm run typecheck`
- `app/frontend`: `npm run build`

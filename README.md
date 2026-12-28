# Jawab Aya?

A private job application tracker for students and graduates in Pakistan.

**Status:** in progress. The frontend and backend are connected. Features come next.

**Tools:** React, TypeScript, Vite, Node, Express. Supabase (PostgreSQL) comes next.

## Folders

```
app/
  backend/
    src/
      config/       settings
      middleware/   error handling
      routes/       API addresses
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

You need Node 22.12 or newer. Use two terminals.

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

# Jawab Aya?

A private job application tracker for students and graduates in Pakistan.

**Live site:** https://jawab-aya.vercel.app

**Status:** in progress. The frontend, backend and Supabase are connected and online. Google login, first-time setup, the privacy rules, adding an application, the list of applications, the details page, Home, Settings and the Privacy page are built. A demo page and installing on a phone come next.

**Tools:** React, TypeScript, Vite, Node, Express, Supabase (PostgreSQL), Vercel.

## Folders

```
app/
  backend/
    src/
      config/       settings
      middleware/   login check and error handling
      routes/       API addresses
      services/     calls to Supabase
      app.ts        the Express app
      server.ts     starts the app on your computer
    tests/
  frontend/
    public/
    src/
      api/          requests to the backend
      auth/         login, and who can open which page
      components/   shared parts
      pages/        one file for each page
      styles/       colours and basic styles
```

The database is in `app/supabase`:

- `migrations/` has the tables, privacy rules and database functions
- `tests/` has the database tests. They use made-up students and roll everything back

## Run it on your computer

You need Node 22.12 or newer and a free Supabase project.

In `app/backend` and `app/frontend`, copy `.env.example` to `.env` and fill in your project address and publishable key.

In Supabase, turn on Google under Authentication, then Sign In / Providers, and turn off Email. Add `http://localhost:5173/**` to the redirect URLs.

Then use two terminals.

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
- Database: run each file in `app/supabase/tests` in the Supabase SQL editor. The result should be `ALL PASSED`

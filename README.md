# Jawab Aya?

A private job application tracker for students and graduates in Pakistan.

**Live site:** https://jawab-aya.vercel.app

**Demo, no login needed:** https://jawab-aya.vercel.app/demo

![The Home page with the next interview, a question about a waiting application, and totals](app/screenshots/home.png)

## What it does

- Saves each application with its company, role, date, source, CV version and notes
- Asks "Jawab aya?" (did they reply?) when a company is quiet, and writes a polite follow-up message
- Shows how many companies replied, and which sources work best
- Keeps the job description, because companies often delete the post
- Adds interviews to your calendar
- Keeps your list private. You can download it or delete everything at any time
- Can be added to a phone's home screen

It also shows a reply score for each company, such as "4 of 10 students got a reply", without any names. A score opens after 5 students.

| Applications | Application details |
|---|---|
| ![A table of applications with their status and waiting time](app/screenshots/applications.png) | ![One application with its interview, timeline and job description](app/screenshots/details.png) |

| Home on a phone | Applications on a phone | Add an application |
|---|---|---|
| ![Home on a phone](app/screenshots/phone-home.png) | ![Applications on a phone](app/screenshots/phone-applications.png) | ![The form on a phone](app/screenshots/phone-add.png) |

The pictures show the demo. All companies in them are made up.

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
      demo/         sample data, and answers for the demo inside the browser
      pages/        one file for each page
      styles/       colours and basic styles
```

The database is in `app/supabase`:

- `migrations/` has the tables, privacy rules and database functions
- `seed/` has the first companies for the search
- `tests/` has the database tests. They use made-up students and roll everything back

## Run it on your computer

You need Node 22.12 or newer and a free Supabase project.

In `app/backend` and `app/frontend`, copy `.env.example` to `.env` and fill in your project address and publishable key.

In Supabase, turn on Google under Authentication, then Sign In / Providers, and turn off Email. Use the client ID and secret of your own Google Cloud client. Put the same client ID in `app/frontend/src/auth/google.ts`, and add `http://localhost:5173/` to the client's authorized redirect URIs.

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

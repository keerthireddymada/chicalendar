## Chicalendar

Personal calendar app built with Next.js, Prisma, and Postgres-ready deployment for Vercel.

## Local Development

1. Install dependencies:

```bash
npm install
```

2. Set `DATABASE_URL` in `.env`.
3. Push the Prisma schema:

```bash
npx prisma db push
```

4. Start the app:

```bash
npm run dev
```

Open `http://localhost:3000`.

## Deploy to Vercel

1. Create a hosted Postgres database.
   Good options: Neon, Supabase, or Vercel Postgres.
2. Copy its connection string into the `DATABASE_URL` environment variable in Vercel.
3. Import this repo into Vercel.
4. Deploy.

Because this app now targets Postgres, it is suitable for Vercel deployment. Local SQLite should not be used for production on Vercel.

## Notes

- `postinstall` runs `prisma generate` automatically during install/build.
- After changing your database provider, update your local `.env` to a Postgres URL before running the app again.

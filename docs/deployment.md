# Deployment

[Back to the README](../README.md)

The app runs at <https://sudu-ai-pre-task.vercel.app>, on three free services: Vercel (web app), Render
(API) and Neon (PostgreSQL). Neon is used because Render's own free databases expire after 30 days.

To deploy your own copy:

1. **Neon:** create a project and copy its **direct** connection string, with connection pooling turned
   off. Migrations take a lock that does not work through Neon's pooler.
2. **Render:** choose New, then Blueprint, and select this repository. Render reads `render.yaml` and
   asks for `DATABASE_URL`. Paste the connection string. The tables are created when the API starts.
3. **Demo data:** from your computer, run
   `DATABASE_URL="<connection string>" npm run db:seed`.
4. **Vercel:** in `vercel.json`, change the `onrender.com` address to your own. Push, then
   import the repository in Vercel and keep the root directory as it is.

Vercel forwards `/api` requests to Render, so the browser sees a single site and the API needs no
CORS setup. Render's free plan sleeps after 15 minutes without traffic, so the first request after
that is slow.

The demo user's password is public. Use it only for a demo that holds no real data.

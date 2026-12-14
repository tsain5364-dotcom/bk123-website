# BK123 Free-to-Play Portal

This starter is for a lawful free-to-play gaming portal with **non-cash points only**.

## Included
- Mobile-first landing page in `public/index.html`
- Express API for registration/login
- PostgreSQL user accounts and non-cash points
- Admin-only endpoint to adjust non-cash points
- Render Blueprint for deployment

## Important limits
There are no deposits, wagers, cash prizes, withdrawals, or conversion of points into money. Do not add cash gambling features.

## Deploy overview
1. Upload all project files to a GitHub repository, keeping the `public` folder.
2. Create a PostgreSQL database (for example, Neon) and copy its connection string into the hosting provider's private environment settings as `DATABASE_URL`.
3. Deploy the repository on Render using the included `render.yaml`.
4. Set `ADMIN_PASSWORD` to a strong private password in Render environment settings. Never put it in GitHub or send it in chat.
5. Set `JWT_SECRET` to a long random secret if not automatically generated.

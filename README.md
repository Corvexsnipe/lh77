# LUMA HEARTS

Every Love Story Deserves a Place.

LUMA HEARTS is a MySQL-backed QR Couple Card platform with a Next.js customer-facing website and an Express.js backend.

## Architecture

- `frontend/`: Next.js, React, TypeScript, Tailwind CSS
- `backend/`: Node.js, Express.js, TypeScript, MySQL, JWT sessions, bcrypt password/PIN hashing
- `backend/migrations/`: versioned relational database migrations with foreign keys, indexes, transactions, audit/history tables
- `backend/uploads/`: private server-side media storage (created at runtime; never committed)

## Local quick start

The project is a Next.js application with an Express API workspace. Run these commands from the extracted project root:

```bash
npm install
npm run setup       # creates env files and asks for the MySQL connection URL
npm run db:init
ADMIN_USERNAME=LumaAdmin ADMIN_PASSWORD='choose-a-long-secure-password' npm run admin:create
npm run dev         # starts Next.js on localhost:3000 and the API on localhost:4000
```

Open `http://localhost:3000`. The admin portal is `http://localhost:3000/luma-hearts-admin-panel`.

## Detailed setup

1. Install Node.js 20+, FFmpeg (used for video thumbnails), and dependencies:

   ```bash
   npm install
   ```

2. Configure backend environment:

   ```bash
   cp backend/.env.example backend/.env
   ```

   Set:

   ```env
   MYSQL_URL=mysql://user:password@host:3306/default
   JWT_SECRET=long-random-production-secret
   PUBLIC_APP_URL=https://lumahearts.com
   FRONTEND_URL=https://lumahearts.com
   SMTP_HOST=your-smtp-host
   SMTP_PORT=587
   SMTP_USER=your-smtp-user
   SMTP_PASS=your-smtp-password
   SMTP_FROM='LUMA HEARTS <no-reply@lumahearts.com>'
   ```

3. Configure frontend environment:

   ```bash
   cp frontend/.env.example frontend/.env
   ```

   Set `NEXT_PUBLIC_API_URL` to the backend `/api` URL.

4. Initialize or update the MySQL schema:

   ```bash
   npm run db:init
   ```

5. Create the initial owner/admin account. Do not hardcode this password in source control:

   ```bash
   ADMIN_USERNAME=LumaAdmin ADMIN_PASSWORD='choose-a-long-secure-password' npm run admin:create
   ```

6. Run development servers:

   ```bash
   npm run dev
   ```

   Frontend: `http://localhost:3000`  
   Backend: `http://localhost:4000/api/health`  
   Admin portal: `http://localhost:3000/luma-hearts-admin-panel`

## Production build

```bash
npm run build
npm run start -w backend
npm run start -w frontend
```

Use HTTPS in production, a strong unique `JWT_SECRET`, a restricted MySQL user, private upload storage outside the public web root, regular database backups, and a reverse proxy such as Nginx or Coolify.

## Deploy on Coolify

The repo ships a single root `Dockerfile` and `docker-compose.yml` — one `app` container runs **both** the Next.js frontend and the Express API (the frontend serves the site on `:3000` and proxies `/api/*` to the API inside the same container), plus a `db` MySQL service.

1. In Coolify, create a new resource: **Project → + Resource → Docker Compose** and point it at this repo/branch. Coolify auto-detects `docker-compose.yml`.
2. In the service's **Environment Variables**, set:

   ```env
   JWT_SECRET=long-random-secret-min-32-chars
   PUBLIC_APP_URL=https://yourdomain.com
   MYSQL_PASSWORD=long-random-password   # URL-safe characters only (no @ : / # ?)
   SMTP_HOST=...                          # optional, for password-reset emails
   SMTP_PORT=587
   SMTP_USER=...
   SMTP_PASS=...
   SMTP_FROM=LUMA HEARTS <no-reply@yourdomain.com>
   ```

   To use an existing/external MySQL instead of the bundled `db` service, set `MYSQL_URL=mysql://user:password@host:3306/lumahearts`.
3. Assign your domain to the **`app` service, port 3000**. One domain only — the browser talks to the frontend, and `/api/*` is proxied internally, so no second domain or CORS is needed.
4. Deploy. On start, `scripts/start.sh` applies pending migrations (idempotent, tracked in `schema_migrations`), starts the API, then serves the frontend.
5. Create the owner/admin account once from the `app` container terminal:

   ```bash
   cd /app/api
   ADMIN_USERNAME=LumaAdmin ADMIN_PASSWORD='choose-a-long-secure-password' node scripts/create-admin.js
   ```

Persistence: `mysql-data` and `uploads-data` named volumes hold the database and all private media/QR images — both survive redeploys. Generate production QR batches only after `PUBLIC_APP_URL` is set to the final HTTPS domain, since QR images embed it permanently.

## Security model

- Passwords and PINs are bcrypt-hashed; plaintext credentials are never stored.
- QR activation uses database transactions and row locking to prevent duplicate simultaneous activation.
- QR image URLs use cryptographically random tokens. Human-readable card IDs are not authentication secrets.
- Direct profile URLs always require the couple PIN.
- QR scan PIN enforcement is controlled by the owner through Security Settings.
- Private media requires short-lived signed media authorization; public/QR media is only visible according to its configured visibility.
- Administrative actions are written to `admin_audit_logs`.
- Customer sessions can be revoked in `user_sessions`.

## Operational notes

- The owner can generate QR batches, export Card IDs, download ZIPs, and print QR sheets from QR Code Management.
- `UNREGISTER THIS QR` archives the prior profile association, releases the card, and preserves activation/audit history without transferring old media to a future customer.
- Email delivery requires the SMTP variables above. Without SMTP, password-reset links are only written to the backend log outside production.
- Generate production QR batches only after `PUBLIC_APP_URL` is set to the final HTTPS domain; QR images embed that URL permanently. If the domain changes, run `npm run qrs:rebuild` to regenerate every existing QR image.
- Image thumbnails are generated with Sharp and video thumbnails with FFmpeg. Verify FFmpeg is installed on the production host.

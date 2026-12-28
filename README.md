# LaaLoop

LaaLoop is a browser-local virtual photobooth with both Solo Photobooth and Remote Friends Photobooth experiences.

## Run locally

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`. Camera access requires localhost or HTTPS.

## Friends Photobooth setup

1. Create a Supabase project.
2. Run `20261228_friends_photobooth.sql` and `20261228151200_personalized_invitation.sql` from `supabase/migrations` in order. The participant-to-participant message migration is legacy and no longer needed.
3. Copy `.env.example` to `.env.local`.
4. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `FRIENDS_ACCESS_SECRET`.
5. Keep `SUPABASE_SERVICE_ROLE_KEY` and `FRIENDS_ACCESS_SECRET` only in server/deployment environment variables.
6. Restart the Next.js development server.

The invitation system uses cryptographically random tokens, hashed server-side credentials, httpOnly participant cookies, signed photo URLs, and private Supabase Storage. Friend status updates use Supabase Broadcast plus a polling fallback.

## Build

```powershell
npm run build
npm run start
```

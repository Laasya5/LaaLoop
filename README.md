# LaaLoop — Virtual Photobooth

Capture moments, recreate poses, and make memories together—even when friends are apart.

**Live website:** [laa-loop.vercel.app](https://laa-loop.vercel.app) | **GitHub repository:** [Laasya5/LaaLoop](https://github.com/Laasya5/LaaLoop)

LaaLoop is a browser-based photobooth with a solo experience and a collaborative Friends Photobooth.

## Features

### Solo Photobooth

- Uses the browser camera with permission through the MediaDevices API.
- Records video and captures the selected number of photos at the configured interval.
- Lets you choose from Polaroids, photo strip, grid, scrapbook, contact sheet, and custom layouts.
- Exports the finished photo layout as one image and lets you download individual photos or the recording.
- Keeps solo media in the browser; it is not uploaded to the Friends storage backend. The current solo result is held in memory and will not survive a page refresh.

### Friends Photobooth

- Create an invite-only session and choose a layout, participant limit, photo count, and invitation expiry.
- The setup screen currently offers 2–6 participants and 2, 4, 6, or 8 photos per participant.
- Add an optional invitation note of up to 500 characters. The recipient sees the note and the host's submitted photos on the invitation page.
- Show the host's photos as pose references, matched to the invited participant's photos by photo number.
- Arrange submitted photos as vertical paired strips, horizontal paired strips, alternating layouts, a two-column grid, scrapbook, or custom layout.
- In paired strips, corresponding photos share one Polaroid frame: side by side in vertical strips, or top and bottom in horizontal strips.
- Download the combined composition as JPEG or PNG, or download individual photos.
- Use Supabase Broadcast for session updates, with polling as a fallback.

## Technology

| Area | Technology |
| --- | --- |
| Framework | Next.js 16 App Router |
| UI | React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS 4 and custom CSS |
| Icons | Lucide React |
| Camera and recording | Browser MediaDevices and MediaRecorder APIs |
| Photo composition | Canvas 2D API |
| Backend | Next.js Route Handlers |
| Database | Supabase Postgres |
| Friends photo storage | Private Supabase Storage bucket (`friends-sessions`) |
| Live session updates | Supabase Realtime Broadcast, with polling fallback |
| Hosting | Vercel |

## Project structure

```text
app/
  api/friends/sessions/       # Friends session API routes
  friends/
    join/[token]/             # Invitation and join experience
    session/[token]/
      capture/                # Camera capture and pose references
      results/                # Combined layouts and downloads
      waiting/                # Participant status and invitation sharing
    layout-renderer.ts        # Friends Canvas composition
    pose-reference-gallery.tsx
    setup/                    # Create a Friends session
  results/                    # Solo results and downloads
  studio/
    page.tsx                  # Solo setup
    record/
      page.tsx
      [sessionId]/page.tsx
      record-session.tsx
  composition.ts              # Live video composition
  photo-export.ts             # Solo photo layout exports
  session-store.ts            # Solo configuration and in-memory result
  globals.css
lib/
  friends/                    # Session and invitation security helpers
  supabase/                   # Browser and server Supabase clients
public/
  laaloop-logo.png
supabase/
  migrations/                 # Database and storage setup
```

## Run locally

### Requirements

- Node.js 20.9 or newer
- npm
- A modern browser with camera access
- A Supabase project to use Friends Photobooth

### 1. Clone and install

```bash
git clone https://github.com/Laasya5/LaaLoop.git
cd LaaLoop
npm install
```

### 2. Configure Supabase

Create a Supabase project, then run these migrations in order in the Supabase SQL Editor:

1. `supabase/migrations/20261228_friends_photobooth.sql`
2. `supabase/migrations/20261228151200_personalized_invitation.sql`

The older `20261228145700_friends_messages.sql` migration is for the retired participant-to-participant messaging feature and is not needed for the current invitation note.

Copy `.env.example` to `.env.local` and fill in the values from your Supabase project:

```text
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SERVICE_ROLE_KEY=
FRIENDS_ACCESS_SECRET=
```

`SUPABASE_SERVICE_ROLE_KEY` and `FRIENDS_ACCESS_SECRET` must remain server-side. Do not commit `.env.local` or expose these values in browser code.

### 3. Start the development server

```bash
npm run dev
```

Open the local URL printed by Next.js (usually `http://localhost:3000`). Camera access requires HTTPS or localhost.

### 4. Validate or run a production build

```bash
npm run lint
npm run build
npm run start
```

## Data and privacy

- The browser asks for camera permission before using the camera.
- Solo recordings and photos are processed in the browser and are not uploaded by the app. Solo results are temporary and live in browser memory.
- Friends sessions store session and participant data in Supabase Postgres and submitted photos in the private `friends-sessions` Storage bucket so participants can collaborate across devices.
- Friends access is based on invitation/session credentials; the app hashes session access tokens server-side and uses HTTP-only participant cookies.
- Invitation links have a configurable expiry. Do not share an invite link publicly if the session is intended to remain private.

## Manual checks

- Allow camera access and complete a solo recording; check the captured photo count and download the video and photo layout.
- Create a Friends session, submit the host photos, then open the invite from another browser or device.
- Confirm that the invitation note and pose references appear, submit the invited participant's photos, and inspect both paired strip layouts.
- Download the JPEG and PNG compositions and verify the images on the target device.
- Check the setup, capture, invitation, waiting, and results pages on desktop and on mobile in portrait and landscape.

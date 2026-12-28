# mysoovup

Music streaming platform for independent artists and listeners — **mysoovup.com**.

- **Listeners** stream music, like songs, follow artists and build playlists.
- **Artists** upload tracks, publish releases and see their stats in the artist studio.
- **Admins** approve artists and tracks and curate the home page from the admin panel.
- **Partner apps** read the catalog through the partner API and sell tracks in their own apps.

## Stack

| Part | Tech |
| --- | --- |
| Frontend | React 19, Vite, React Router, TanStack Query, Zustand, Tailwind CSS 4 |
| Backend | Node.js, Express 5, TypeScript, Zod |
| Database | MongoDB (Atlas) with Mongoose |
| Audio | ffmpeg on the server (streaming files, previews, waveforms) |

```
mysoovup/
├── client/   React app (listener app, artist studio, admin panel)
└── server/   Express API (auth, catalog, uploads, partner API)
    └── src/
        ├── config/    env + database connection
        ├── models/    Mongoose models
        ├── modules/   one folder per feature (routes, schemas, service)
        ├── middleware/
        └── scripts/   seed and maintenance scripts
```

## Run it locally (VS Code)

Requirements: **Node.js 20+**. ffmpeg comes bundled (`ffmpeg-static`), so nothing else to install. If your npm blocks install scripts, run `npm install-scripts approve esbuild fsevents ffmpeg-static` once.

1. Install everything from the project root:
   ```bash
   npm install
   ```
2. Create `server/.env` from the example and fill it in:
   ```bash
   cp server/.env.example server/.env
   ```
   - `MONGODB_URI` — your Atlas connection string (database name `mysoovup`)
   - `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` — two different long random strings:
     `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
   - `ADMIN_EMAIL` / `ADMIN_PASSWORD` — your admin login
3. In MongoDB Atlas, open **Network Access** and add your current IP address.
4. Prepare the database (indexes, admin account, genres, home sections):
   ```bash
   npm run seed
   ```
5. Start the API and the web app together:
   ```bash
   npm run dev
   ```
   - Web app: http://localhost:5173
   - API: http://localhost:4000/api/health

## Scripts (from the root)

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs API and web app with live reload |
| `npm run build` | Builds both for production |
| `npm run typecheck` | Type-checks both |
| `npm run seed` | Syncs indexes, creates admin, genres and home sections (safe to re-run) |

## API overview

All endpoints are under `/api`. Errors always look like:
`{ "error": { "message": "...", "code": "BAD_REQUEST", "details": { "field": "problem" } } }`

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/health` | API and database status |
| POST | `/auth/register` | `{ email, password, displayName, accountType: "listener" \| "artist", artistName? }` |
| POST | `/auth/login` | `{ email, password }` |
| POST | `/auth/refresh` | New access token from the refresh cookie |
| POST | `/auth/logout` | Clears cookies |
| POST | `/auth/logout-all` | Signs out every device |
| GET | `/auth/me` | Current user and artist profile |
| GET | `/genres` | Active genres |
| GET | `/studio/overview` | Artist stats and recent uploads (artist only) |
| GET | `/studio/tracks` | Artist's tracks, `?status=` filter |
| POST | `/studio/tracks` | Multipart: `audio` file, optional `cover`, `title`, `genres`, `featuredArtists`, `explicit` |
| GET / PATCH / DELETE | `/studio/tracks/:id` | Read, edit details and sale price, delete |
| POST | `/studio/tracks/:id/cover` | Replace cover (`image` field) |
| POST | `/studio/tracks/:id/publish` · `/unpublish` · `/reprocess` | Track actions |
| POST | `/studio/tracks/:id/ai-review` | Artist asks for a human review of an AI flag (`{ message? }`) |
| PATCH | `/studio/profile` | Artist name, bio, country, links |
| POST | `/studio/profile/avatar` · `/banner` | Profile images (`image` field) |

### Listener API

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/home` | Home page sections (managed as CMS rows), cached 60s |
| GET | `/search?q=` | Top result, songs, artists, playlists |
| GET | `/tracks/:id` | One song with lyrics and credits |
| GET | `/artists/:slug` | Artist profile, popular songs, all songs |
| GET | `/genres/:slug` | Popular and new songs, artists in a genre |
| POST / DELETE | `/tracks/:id/like` | Like or unlike |
| POST / DELETE | `/artists/:id/follow` | Follow or unfollow |
| POST | `/plays` | Reported by the player after 30s (or half a short song); deduplicated |
| GET | `/me/likes` · `/me/following` · `/me/recent` · `/me/playlists` | The listener's library |
| POST | `/playlists` | Create |
| GET / PATCH / DELETE | `/playlists/:id` | Read, rename, change privacy, delete |
| POST / DELETE | `/playlists/:id/tracks` · `/playlists/:id/tracks/:trackId` | Add or remove songs |
| POST | `/playlists/:id/reorder` | Move a song |

### The player

- One audio element at the app root, so music never stops when you change pages.
- Queue with play next / add to queue, shuffle (restorable order), repeat all / one.
- Next song is preloaded for instant starts; 256 kbps AAC with instant seeking.
- Lock screen, headphone and media-key controls (Media Session API).
- Keyboard: Space play/pause, ←/→ seek 5s, Shift+←/→ previous/next, M mute, Shift+S shuffle.
- Remembers the queue, position, volume and modes between visits.

### Admin API (admin accounts only)

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/admin/stats` | Counts and plays per day (30 days) |
| GET | `/admin/artists?status=&q=` | With how many tracks each has waiting |
| POST | `/admin/artists/:id/approve` · `reject` · `suspend` · `reinstate` | Approving publishes the artist's waiting tracks; suspending takes their live tracks down |
| PATCH | `/admin/artists/:id` | `{ verified }` |
| GET | `/admin/tracks?status=&q=` | `status` can also be `processing_failed` |
| POST | `/admin/tracks/:id/approve` · `reject` · `remove` · `restore` | `reject` needs `{ reason }` |
| POST | `/admin/tracks/:id/ai` | `{ decision: "human" \| "ai", note? }`; final say on the AI check |
| POST | `/admin/tracks/:id/ai-scan` | Run the AI scan again |
| GET / PATCH | `/admin/users` · `/admin/users/:id` | Change role or suspend (signs them out) |
| GET / POST / PATCH / DELETE | `/admin/genres` | Plus `POST /admin/genres/reorder` |
| GET / POST / PUT / DELETE | `/admin/home-sections` | Home page rows; plus `POST /admin/home-sections/reorder` |
| GET / PATCH | `/admin/playlists` · `/admin/playlists/:id` | Mark playlists as curated |

### AI-generated music check

Only songs confirmed as made by people can be sold in partner stores. AI-generated songs still stream on mysoovup, with an "AI" label.

1. **The artist answers at upload** (required): made by people, made with some AI help, or fully AI-generated.
2. **Automatic scan** (Sightengine `ai_music` model): after processing, a 60-second excerpt of the original file is scored from 0 (human) to 1 (AI). Set `SIGHTENGINE_API_USER` / `SIGHTENGINE_API_SECRET` in `server/.env`. Without keys, nothing is cleared automatically.
3. **One rule decides** (`server/src/services/aiPolicy.ts`), stored as `aiStatus`:
   - an admin's decision always wins
   - declared fully AI, or score ≥ `AI_SCORE_BLOCK` (0.85) → `ai`
   - "some AI help", score ≥ `AI_SCORE_REVIEW` (0.5), no scan, or a failed scan → `needs_review`
   - declared made by people with a low score → `cleared`
4. **Admin → Tracks → AI review**: listen, then choose *Made by people* or *AI-generated*. Artists can ask for a review of an AI flag from the track page.

A track is for sale only when `aiStatus` is `cleared` **and** the artist turned selling on. The partner API only ever returns those tracks.

### Uploads and audio processing

1. The artist uploads a WAV, FLAC, MP3, M4A, AIFF or OGG file (up to `MAX_AUDIO_MB`, default 1 GB).
2. The original is kept privately in `storage/originals` (used later for partner downloads).
3. A background job runs ffmpeg to make a 256 kbps AAC streaming file, a 30-second preview, a waveform and the duration, and pulls embedded cover art if the artist didn't add one.
4. Streaming files, previews and images are served from `/media/...` with range support for instant seeking.
5. Publishing needs finished audio and cover art. Approved artists go live immediately; new artists' tracks wait in review until an admin approves the artist.

Auth uses httpOnly cookies (15-minute access token, 30-day refresh token). Mobile apps can send `Authorization: Bearer <token>` instead.

## Deploying to the VPS

Everything for production is in `deploy/`. The server can already host other sites (e.g. mysoov.tv); mysoovup gets its own Nginx site file, its own PM2 process and its own port (4100), and nothing else is touched.

**Production layout**

| What | Where |
| --- | --- |
| Code | `/var/www/mysoovup` (git clone) |
| Settings | `/var/www/mysoovup/server/.env` (`chmod 600`, never in git) |
| Uploaded media | `/var/lib/mysoovup/storage` (outside the code folder) |
| API | PM2 process `mysoovup-api` on `127.0.0.1:4100` |
| Web app + media | Served by Nginx directly; `/api` is forwarded to Node |

**First time**

1. At your domain registrar, add two **A records** pointing to the VPS IP: `mysoovup.com` and `www.mysoovup.com`.
2. On the VPS:
   ```bash
   sudo mkdir -p /var/www && sudo chown $USER: /var/www
   git clone https://github.com/parvez94/mysoovup.git /var/www/mysoovup
   cd /var/www/mysoovup
   sudo bash deploy/setup.sh mysoovup.com you@example.com
   ```
   It asks for your MongoDB connection string once, creates `server/.env` with new secrets, installs anything missing, builds, starts the API, sets up Nginx and the SSL certificate. Safe to run again.
3. In MongoDB Atlas → Network Access, add the server IP the script prints, then remove `0.0.0.0/0`.

**Updates**

```bash
cd /var/www/mysoovup && bash deploy/update.sh
```

**Useful commands**: `pm2 logs mysoovup-api`, `pm2 status`, `pm2 restart mysoovup-api` (after editing `.env`), `sudo nginx -t && sudo systemctl reload nginx`.

**Backups**: the database is backed up by Atlas. The uploaded music lives only on the VPS disk, so copy `/var/lib/mysoovup/storage/originals` and `images` to storage outside the VPS regularly.

## Roadmap

1. ✅ Project setup, data models, auth
2. ✅ Artist studio: upload → ffmpeg processing → track management, artist profile
3. ✅ Listener app: home feed, search, artist/genre/playlist/song pages, full player and queue, likes, follows, library
4. ✅ Admin panel: artist and track approvals, users and roles, home page rows (CMS), genres, curated playlists, stats
5. Partner API: API keys, catalog, previews, sales and download links
6. ✅ Deployment kit for the VPS (Nginx, SSL, PM2, setup and update scripts)

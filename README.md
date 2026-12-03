# Watch Party

The Watch Party site: every stream at once in a grid (like MultiTwitch), with the
schedule, groups, brackets and match stats.

- **Tournaments, matches and stats** come from the Realtime site's Watch Party API
  (`/api/watchparty/...`), managed in Realtime's admin under **Watch Party**.
- **Streams** (Twitch and YouTube) and each tournament's **prizes** are managed
  here, at `/admin`, and kept in this site's own Upstash Redis database.

## Pages

| Page | What it shows |
| --- | --- |
| `/` | The streams, the next three days of matches, results, the tournaments |
| `/schedule` | Every upcoming match by day (with countdowns); results; one tournament at a time |
| `/tournaments/[id]` | Matches, teams (with rosters), groups, bracket, player stats and prizes |
| `/matches/[id]` | The score, each map, and every player's stats |
| `/admin` | The streams: add, name, order, hide, remove (password) |
| `/admin/prizes` | Each tournament's prizes, and the team in each place as it finishes |

## Putting it on Vercel

1. Import this repository as a new Vercel project.
2. **Storage** tab → add **Upstash for Redis** (free plan) and connect it to the
   project. Vercel adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` by itself.
3. **Settings → Environment Variables**:
   - `ADMIN_PASSWORD`: a long password of your own. Anyone with it can change
     the streams. Changing it signs everyone out.
   - `REALTIME_URL` (optional): defaults to `https://www.realtimeprod.com`.
4. Deploy, then open `/admin` and add the streams.

Twitch only plays on sites it can see the address of, which the site handles by
itself; there's nothing to register with Twitch.

## On your own computer

```bash
npm install
npm run dev        # http://localhost:3300
npm test
```

`.env.local` (not committed) holds `ADMIN_PASSWORD` and `REALTIME_URL`. Point
`REALTIME_URL` at `http://localhost:3000` to read from the Realtime dev server.
Without the Upstash variables the streams and prizes are kept in `.data/`.
With them (as when you copy Vercel's variables into `.env.local`), saving here
changes the live site.

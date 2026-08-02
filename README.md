# YouTube Watch Party

Watch YouTube videos together in sync with friends: create a room, share the
code, and everyone's play/pause/seek/video stays in sync. The host controls
who else can control playback.

Built with **Spring Boot** (backend) + **React** (frontend) instead of the
suggested Node/Express stack.

Live URL: _add your deployed link here after you deploy it_

## Tech stack

| Layer      | Technology                                   |
|------------|-----------------------------------------------|
| Frontend   | React + Vite (plain JS)                       |
| Backend    | Spring Boot 3 (Java 17)                       |
| Realtime   | STOMP over WebSocket (Spring's WebSocket support + SockJS + @stomp/stompjs on the client) |
| Video      | YouTube IFrame Player API (via `react-youtube`) |
## Project structure

```
watchparty/
  backend/     Spring Boot app (Java)
  frontend/    React app (Vite)
```


The backend starts on **http://localhost:8080**.

### 2. Frontend

Requirements: Node.js 18+

```bash
cd frontend
npm install
npm run dev
```

The frontend starts on **http://localhost:5173** and is already configured
(see `frontend/.env`) to talk to the backend at `http://localhost:8080`.

Open two different browser tabs (or one normal + one incognito) at
`http://localhost:5173`, create a room in one tab, and join it with the room
code in the other to see the sync in action.

## How it works (architecture)

1. **Create a room** — the frontend calls `POST /api/rooms`, the backend
   generates a 6-character room code and stores an empty `RoomState` in
   memory. No one has joined yet.
2. **Join a room** — the frontend opens a WebSocket connection to `/ws`
   (STOMP over SockJS), subscribes to `/topic/room/{roomId}`, and sends a
   `join` message to `/app/join`. The backend makes the **first** person to
   join a room the **Host**, everyone else joins as a **Participant**.
3. **Playback control** — when the Host/Moderator clicks Play, Pause, Seek,
   or changes the video, the client publishes a message to `/app/play`,
   `/app/pause`, `/app/seek`, or `/app/changeVideo`. The backend checks the
   sender's role, updates the room's shared state, and broadcasts a
   `sync_state` event to `/topic/room/{roomId}` — every browser subscribed to
   that topic receives it and updates its own player to match.
4. **Roles** — the Host can promote a Participant to Moderator (or back) via
   `/app/assignRole`, or remove someone via `/app/removeParticipant`. Both
   are rejected server-side unless the sender is actually the Host — the
   frontend also hides those buttons from non-hosts, but the real
   enforcement happens in `RoomService` on the backend.
5. **Drift correction** — while the video is playing, the Host's client
   quietly re-sends its current playback time every 5 seconds so that
   participants who joined late or fell behind (buffering, etc.) catch back up.

### Why STOMP instead of raw WebSockets / Socket.IO?

Spring Boot has first-class support for STOMP over WebSocket
(`spring-boot-starter-websocket`), which gives us topic-based
publish/subscribe (`/topic/room/{roomId}`) for free — very similar to how
Socket.IO "rooms" work, but built into the framework instead of a separate
library.

## Role permissions

| Role        | Play / Pause / Seek / Change video | Assign roles | Remove participants |
|-------------|:-----------------------------------:|:-------------:|:---------------------:|
| Host        | ✅ | ✅ | ✅ |
| Moderator   | ✅ | ❌ | ❌ |
| Participant | ❌ | ❌ | ❌ |

The Host role is only ever assigned automatically (whoever joins an empty
room first). If the Host leaves, the next participant in line automatically
becomes Host so the room never gets stuck without one.

## Deploying

The two apps deploy independently:

- **Backend** → Render or Railway (they both support long-lived WebSocket
  connections). Build command: `mvn clean package`, start command:
  `java -jar target/watchparty-backend-1.0.0.jar`. Set the
  `app.cors.allowed-origins` property (or an env var override) to your
  deployed frontend URL.
- **Frontend** → Vercel, Netlify, or Render static site. Build command:
  `npm run build`, output directory: `dist`. Set `VITE_API_BASE` to your
  deployed backend URL.

After deploying both, update the "Live URL" line at the top of this file.

## Known trade-offs (MVP scope)

- Rooms are stored in memory, so they disappear if the backend restarts —
  fine for a demo, would need a database (Postgres/Mongo) for persistence.
- No login/auth — anyone with the room code can join as a Participant.
- No horizontal scaling (Redis pub/sub etc.) — one backend instance handles
  all rooms, which is enough for a small watch party but wouldn't scale to
  1000+ concurrent users without the bonus items from the spec.

Note : I also Take Help of Ai for Faster Development
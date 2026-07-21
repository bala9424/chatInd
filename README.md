# ChatInd - Global Anonymous Stranger Chat Platform

ChatInd is a high-performance, responsive, zero-persistence, anonymous 1-on-1 stranger chat tool optimized for international search ranking and high operational safety.

---

## 🛠️ Technology Stack

* **Frontend**: React.js (Vite compiler), Tailwind CSS v4, Lucide Icons, and Socket.io-client.
* **Backend**: Node.js, Express, Socket.io, and Redis (`ioredis`).
* **Database**: Upstash Redis (Cloud-hosted serverless state store).
* **Infrastructure**: Docker & Docker-Compose (Production multi-container ready).

---

## 📐 System Design & Architecture

```mermaid
graph TD
    ClientA[Client Browser Tab 1] <--> |WebSockets| Backend[Node.js Express Server]
    ClientB[Client Browser Tab 2] <--> |LocalStorage Sync| ClientA
    Backend <--> |Redis Cache| Upstash[Cloud Upstash Redis]
    Backend -.-> |Connection Outage Fallback| MemoryStore[Local InMemory Map Store]
```

### 1. Zero-Persistence Messaging
* Messages are cached directly on Redis with a session-based TTL.
* When a user logs out or leaves a room, the backend deletes active rooms, logs out the user session, and wipes storage logs.
* No persistence database (SQL/NoSQL) is configured, providing guaranteed message anonymity.

### 2. Multi-Tab Session Synchronization & Loop Guard
* Swapped session-storage with `localStorage` utilizing a window storage state sync. Updates on Profile details or logouts sync automatically across tabs in real-time.
* **Loop Prevention**: Connection-specific `socketId` is stripped from persistent profiles on storage writes, combined with deep profile value validation inside storage event listeners. This prevents infinite login emit feedback loops between active tabs.

### 3. Durability & Resilient Failover
* **Backend Durability**: Every Redis transaction is wrapped in explicit `try/catch` handlers. If the Upstash cloud disconnects or query limits are reached, the backend switches to local Javascript Map stores, ensuring 100% server uptime.
* **Frontend Error Shield**: Root elements are surrounded by a React `ErrorBoundary` wrapper. Instead of failing to a blank page on runtime exceptions, users retrieve a custom recover page that clears corrupted local data and reloads with a single click.

### 4. Anti-Abuse & Spam Controls
* **Takeover Prevention**: System performs case-insensitive username checks across active sessions when logging in, rejecting duplicate nicknames.
* **Anti-Spam Initial Limit**: In any new conversation, a user cannot send more than **4 consecutive messages** until the other user replies at least once. This prevents bot messaging and screen flooding.
* **Sanitation Safeguards**: Restricts usernames to at least 5 characters and restricts age inputs to valid numbers between 10 and 99.

### 5. Production Search Engine Optimization (SEO)
* **Metadata Infusion**: Standardized robots directives, crawling index guides, meta descriptions, theme settings, OpenGraph protocols, and Twitter cards inside `index.html`.
* **Public crawler files**: Added `robots.txt` and `sitemap.xml` for search discovery.
* **Search Snippet Ratings**: Structured JSON-LD WebApplication metadata.
* **Marketing Footer**: Keyword-targeted description on the front page focusing on competitor keywords (*Omegle, Chatib, OmeTV, CooMeet, Chathub alternatives*) to drive natural search traffic.

### 6. High-Concurrency Redis Indexes & Memory Performance
* **O(1) Set Indexes**: Transitioned from blocking, linear `KEYS` commands to high-performance, non-blocking $O(1)$ set lookup index scanning (`active_online_users`). This enables sub-millisecond querying even with 1000+ simultaneous online socket connections.
* **Lazy Garbage Cleanup**: Self-cleaning lazy deletion cycles for expired rooms and sessions on Redis, avoiding memory bloat and maintaining database cleanliness.

### 7. Draft-Apply Active Filter Pattern
* **Draft-Apply-Clear workflow**: Users tweak filter specifications (Gender, Country, Age range) in a draft state and commit them on demand using "Apply" or restore all matching lists via a single-tap "Clear All" shortcut.
* **Visual Status & Shortcuts**: Includes a flashing green notification dot on the Filters button if filters are active, teamed with a quick "Clear" shortcut button right outside the dropdown to reset all inputs immediately.
* **Smart Prioritization sorting**: Defaults country filter to `All` to load the full active simulated room count, while automatically sorting identical-country matches to the top of the user list.

### 8. Inactivity Grace Period Modal
* **Double-layered Idle Check**: Operates client-side event trackers (`click`, `mousemove`, `keydown`) synchronized with backend clean-up cycles.
* **30-second warning modal**: After 14.5 minutes of complete system inactivity, a blur-backdrop warning popup appears asking user if they are still online.
* **Active reset ping**: The warning dialog counts down dynamically. Clicking "Yes, Continue Chatting" sends a secure `activity_ping` to update Redis TTL, while failing to respond autocheck logs them out securely at exactly 15 minutes.

---

## ⚡ Setup & Deployment

### Local Development

1. **Start Backend**:
   ```bash
   cd backend
   npm install
   # Create a backend/.env file and configure REDIS_URL
   npm run dev
   ```

2. **Start Frontend**:
   ```bash
   cd frontend
   npm install
   # Create a frontend/.env file and configure VITE_BACKEND_URL
   npm run dev
   ```

### Production Deployment

#### Backend (Render.com)
1. Set **Root Directory** as `backend`.
2. **Build Command**: `npm install`
3. **Start Command**: `node index.js`
4. Set Environment Vector: `REDIS_URL` pointing to your Upstash connection string.

#### Frontend (Vercel.com)
1. Set **Root Directory** as `frontend`.
2. Setup Environment Variables: `VITE_BACKEND_URL` containing your Render backend live endpoint.
3. Deploy!

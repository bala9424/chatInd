import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import Redis from 'ioredis';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const PORT = process.env.PORT || 5000;
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', msg: 'ChatInd backend is running smoothly' });
});

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Configure Redis with fallback to In-Memory store for durability
let redis = null;
let useFallback = false;
const inMemoryStore = {
  sessions: new Map(), // sessionId -> userData
  socketToSession: new Map(), // socketId -> sessionId
  rooms: new Map(), // roomId -> array of messages
};

try {
  redis = new Redis(REDIS_URL, {
    maxRetriesPerRequest: 1,
    connectTimeout: 5000,
    reconnectOnError: () => false
  });

  redis.on('error', (err) => {
    console.warn('⚠️ Redis connection failed. Falling back to local in-memory state store.', err.message);
    useFallback = true;
  });

  redis.on('connect', () => {
    console.log('🔌 Redis connected successfully.');
    useFallback = false;
  });
} catch (err) {
  console.warn('⚠️ Unable to initialize Redis. Using in-memory fallback.', err.message);
  useFallback = true;
}

// Helper: Get active sessions list
async function getActiveUsers() {
  if (useFallback) {
    return Array.from(inMemoryStore.sessions.values());
  }
  try {
    const sessionIds = await redis.smembers('active_online_users');
    if (sessionIds.length === 0) return [];
    
    // Fetch all hashes
    const pipeline = redis.pipeline();
    sessionIds.forEach(id => pipeline.hgetall(`session:${id}`));
    const results = await pipeline.exec();
    
    const activeUsers = [];
    const expiredSessionIds = [];
    
    results.forEach(([err, val], idx) => {
      const sid = sessionIds[idx];
      if (val && val.username) {
        activeUsers.push(val);
      } else {
        expiredSessionIds.push(sid);
      }
    });

    // Clean up expired sessions from Set in background
    if (expiredSessionIds.length > 0) {
      redis.srem('active_online_users', ...expiredSessionIds).catch(err => {
        console.error('Lazy srem error:', err.message);
      });
    }

    return activeUsers;
  } catch (err) {
    console.error('Failed to get active Redis users:', err);
    return Array.from(inMemoryStore.sessions.values());
  }
}

// Helper: Purge User Session (Clear Redis & Notify)
async function purgeUser(sessionId) {
  if (!sessionId) return;
  console.log(`🧹 Purging session data for guest: ${sessionId}`);

  let username = '';
  // 1. Get user details
  if (useFallback) {
    const user = inMemoryStore.sessions.get(sessionId);
    if (user) {
      username = user.username;
      inMemoryStore.sessions.delete(sessionId);
    }
  } else {
    try {
      const user = await redis.hgetall(`session:${sessionId}`);
      if (user && user.username) {
        username = user.username;
      }
      await redis.del(`session:${sessionId}`);
      await redis.srem('active_online_users', sessionId);

      // Find and delete any active rooms associated with this user
      const roomIds = await redis.smembers(`user_rooms:${sessionId}`);
      if (roomIds.length > 0) {
        const pipeline = redis.pipeline();
        roomIds.forEach(r => pipeline.del(r));
        pipeline.del(`user_rooms:${sessionId}`);
        await pipeline.exec();
      }
    } catch (err) {
      console.error('Redis purge error:', err);
    }
  }

  // 2. Broadcast user departure
  if (username) {
    io.emit('user_logged_out', { sessionId, username });
    
    // Broadcast updated list
    const activeUsers = await getActiveUsers();
    io.emit('online_users', activeUsers);
  }
}

io.on('connection', (socket) => {
  console.log(`🔌 New connection: Socket ID ${socket.id}`);

  // 1. Handle Login / Session Register
  socket.on('login', async (userData) => {
    // Expect userData: { sessionId, username, gender, age, country, state, bio }
    const { sessionId, username, gender, age, country, state, bio } = userData;

    if (!sessionId || !username) {
      return socket.emit('login_error', { message: 'Missing sessionId or username' });
    }

    // Check if username is already taken by another active guest session
    const activeUsers = await getActiveUsers();
    const isTaken = activeUsers.some(u => 
      u.username && u.username.toLowerCase() === username.toLowerCase() && 
      u.sessionId !== sessionId
    );

    if (isTaken) {
      return socket.emit('login_error', { message: 'This nickname is already in use by another online guest.' });
    }

    const sessionData = {
      sessionId,
      socketId: socket.id,
      username,
      gender,
      age: String(age),
      country,
      state: state || '',
      bio: bio || '',
      joinedAt: String(Date.now()),
      lastActive: String(Date.now())
    };

    console.log(`👤 User logged in: ${username} (${sessionId})`);

    if (useFallback) {
      inMemoryStore.sessions.set(sessionId, sessionData);
      inMemoryStore.socketToSession.set(socket.id, sessionId);
    } else {
      try {
        await redis.hset(`session:${sessionId}`, sessionData);
        await redis.sadd('active_online_users', sessionId);
        // Expire key after 1 hour (auto-wiped if connection completely dies)
        await redis.expire(`session:${sessionId}`, 3600);
      } catch (err) {
        console.error('Redis write error in login event:', err);
        // fallback set
        inMemoryStore.sessions.set(sessionId, sessionData);
        inMemoryStore.socketToSession.set(socket.id, sessionId);
      }
    }

    socket.emit('login_success', sessionData);

    // Broadcast the updated online list
    const updatedUsers = await getActiveUsers();
    io.emit('online_users', updatedUsers);
  });

  // 2. Heatbeat / Activity Update trigger
  socket.on('activity_ping', async ({ sessionId }) => {
    if (!sessionId) return;
    const now = String(Date.now());
    
    if (useFallback) {
      const user = inMemoryStore.sessions.get(sessionId);
      if (user) {
        user.lastActive = now;
        inMemoryStore.sessions.set(sessionId, user);
      }
    } else {
      try {
        await redis.hset(`session:${sessionId}`, 'lastActive', now);
        await redis.expire(`session:${sessionId}`, 3600); // Reset session TTL on user ping
      } catch (err) {
        console.error('Redis ping error:', err);
      }
    }
  });

  // 3. Handle Private Message
  socket.on('private_message', async ({ id, fromSessionId, toSessionId, msg }) => {
    // get target socket
    let targetSocketId = '';
    let fromUser = null;

    if (useFallback) {
      const targetUser = inMemoryStore.sessions.get(toSessionId);
      if (targetUser) targetSocketId = targetUser.socketId;

      const selfUser = inMemoryStore.sessions.get(fromSessionId);
      if (selfUser) fromUser = selfUser;
    } else {
      try {
        const targetUser = await redis.hgetall(`session:${toSessionId}`);
        if (targetUser && targetUser.socketId) targetSocketId = targetUser.socketId;

        fromUser = await redis.hgetall(`session:${fromSessionId}`);
      } catch (err) {
        console.error('Redis read error in private message:', err);
      }
    }

    if (!fromUser) return;

    const messagePayload = {
      id,
      fromSessionId,
      fromUsername: fromUser.username,
      toSessionId,
      msg,
      timestamp: Date.now()
    };

    // Cache the message in Redis (with TTL) for history support during current session
    // Room ID is sorted combination of alphabetical sessions
    const sortedIds = [fromSessionId, toSessionId].sort();
    const roomId = `room:${sortedIds[0]}_${sortedIds[1]}`;

    if (useFallback) {
      if (!inMemoryStore.rooms.has(roomId)) {
        inMemoryStore.rooms.set(roomId, []);
      }
      const history = inMemoryStore.rooms.get(roomId);
      history.push(messagePayload);
      if (history.length > 100) history.shift(); // Keep only last 100
    } else {
      try {
        await redis.rpush(roomId, JSON.stringify(messagePayload));
        await redis.ltrim(roomId, -100, -1); // Limit length to last 100 messages
        await redis.expire(roomId, 3600 * 2); // Expire in 2 hours of quiet time
        
        // Track rooms associated with both active users for clean O(1) purge later
        await redis.sadd(`user_rooms:${fromSessionId}`, roomId);
        await redis.sadd(`user_rooms:${toSessionId}`, roomId);
        await redis.expire(`user_rooms:${fromSessionId}`, 3600 * 2);
        await redis.expire(`user_rooms:${toSessionId}`, 3600 * 2);
      } catch (err) {
        console.error('Failed to cache message in Redis:', err);
      }
    }

    // Deliver to recipient
    if (targetSocketId) {
      io.to(targetSocketId).emit('private_message_receive', messagePayload);
    }
    
    // Echo acknowledgements back to sender
    socket.emit('message_ack', { id, status: 'delivered' });
  });

  // 4. Request Chat History (used when opening a convo thread to sync)
  socket.on('request_history', async ({ fromSessionId, toSessionId }) => {
    const sortedIds = [fromSessionId, toSessionId].sort();
    const roomId = `room:${sortedIds[0]}_${sortedIds[1]}`;
    let history = [];

    if (useFallback) {
      history = inMemoryStore.rooms.get(roomId) || [];
    } else {
      try {
        const rawLogs = await redis.lrange(roomId, 0, -1);
        history = rawLogs.map(log => JSON.parse(log));
      } catch (err) {
        console.error('Redis read history error:', err);
      }
    }

    socket.emit('chat_history', { toSessionId, history });
  });

  // 5. Get Filtered Users List
  socket.on('fetch_filtered_users', async (filters) => {
    // Expected filters: { gender: 'All/Male/Female', country: 'All/SelectedCountry', ageMin, ageMax }
    const activeUsers = await getActiveUsers();
    const filtered = activeUsers.filter(user => {
      // Don't include self
      if (user.socketId === socket.id) return false;
      
      // Gender Filter
      if (filters.gender && filters.gender !== 'All' && user.gender !== filters.gender) {
        return false;
      }
      
      // Country Filter
      if (filters.country && filters.country !== 'All' && user.country !== filters.country) {
        return false;
      }
      
      // Age Filter
      const ageNum = Number(user.age);
      if (filters.ageMin && ageNum < Number(filters.ageMin)) return false;
      if (filters.ageMax && ageNum > Number(filters.ageMax)) return false;
      
      return true;
    });
    
    socket.emit('filtered_users_list', filtered);
  });

  // 6. Trigger Manual Logout
  socket.on('logout', async ({ sessionId }) => {
    await purgeUser(sessionId);
  });

  // 6. Handle socket disconnection
  socket.on('disconnect', async () => {
    console.log(`🔌 Disconnect event for: Socket ID ${socket.id}`);
    
    let userSessionId = '';
    if (useFallback) {
      userSessionId = inMemoryStore.socketToSession.get(socket.id);
      inMemoryStore.socketToSession.delete(socket.id);
    } else {
      try {
        // Track down sessionId using socketId mapping
        const activeUsers = await getActiveUsers();
        const matchingUser = activeUsers.find(u => u.socketId === socket.id);
        if (matchingUser) {
          userSessionId = matchingUser.sessionId;
        }
      } catch (err) {
        console.error('Redis disconnect check error:', err);
      }
    }

    if (userSessionId) {
      // 3-minute grace period before complete session purge (for client reconnection robustness)
      setTimeout(async () => {
        let isReconnected = false;
        if (useFallback) {
          const currentSession = inMemoryStore.sessions.get(userSessionId);
          // If the profile still has the same old socket ID, they haven't reconnected
          if (currentSession && currentSession.socketId !== socket.id) {
            isReconnected = true;
          }
        } else {
          try {
            const currentSession = await redis.hgetall(`session:${userSessionId}`);
            if (currentSession && currentSession.socketId && currentSession.socketId !== socket.id) {
              isReconnected = true;
            }
          } catch (err) {
            console.error('Connection grace period verification error:', err);
          }
        }

        if (!isReconnected) {
          await purgeUser(userSessionId);
        } else {
          console.log(`🔌 Robust recovery: Guest ${userSessionId} reconnected before purge window closed.`);
        }
      }, 1000 * 60 * 3); // 3 minutes grace period
    }
  });
});

// Periodic background daemon: Clean sessions inactive for > 15 minutes
setInterval(async () => {
  const now = Date.now();
  const inactivityLimit = 15 * 60 * 1000; // 15 mins
  console.log('⏰ running backgrounds active sessions clean cycle...');

  const activeUsers = await getActiveUsers();
  for (const user of activeUsers) {
    const elapsed = now - Number(user.lastActive);
    if (elapsed > inactivityLimit) {
      console.log(`⚠️ guest ${user.username} inactive for 15+ minutes. Auto-purging...`);
      // Kill the socket if connected
      const clientSocket = io.sockets.sockets.get(user.socketId);
      if (clientSocket) {
        clientSocket.emit('auto_logout_timeout');
        clientSocket.disconnect(true);
      }
      await purgeUser(user.sessionId);
    }
  }
}, 60000); // check every minute

httpServer.listen(PORT, () => {
  console.log(`🚀 ChatInd Server is active on port: ${PORT}`);
});

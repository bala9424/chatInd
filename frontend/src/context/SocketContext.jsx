import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

const SocketContext = createContext(null);

const SOCKET_URL = import.meta.env.VITE_BACKEND_URL || 
  (typeof window !== "undefined" && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1"
    ? window.location.origin 
    : 'http://localhost:5000');

export const useSocket = () => useContext(SocketContext);

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const [isOffline, setIsOffline] = useState(typeof navigator !== 'undefined' ? !navigator.onLine : false);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('chatind_user');
      return stored ? JSON.parse(stored) : null;
    } catch (e) {
      return null;
    }
  });
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [messages, setMessages] = useState({}); // roomId -> message[]
  const [activeChatUser, setActiveChatUser] = useState(null);
  const [inbox, setInbox] = useState([]); // thread profiles
  const [history, setHistory] = useState([]); // past contacted profiles
  const [inactiveLoggedOut, setInactiveLoggedOut] = useState(false);
  const [loginError, setLoginError] = useState(null);

  // Inactivity Warning States
  const [showInactivityWarning, setShowInactivityWarning] = useState(false);
  const [inactivityWarningSeconds, setInactivityWarningSeconds] = useState(30);
  const countdownIntervalRef = useRef(null);

  // References to keep event handlers fresh without re-binding
  const activeChatUserRef = useRef(activeChatUser);
  const timeoutRef = useRef(null);

  // Monitor Window Network Status (Online / Offline)
  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      if (socket && !socket.connected) {
        socket.connect();
      }
    };
    const handleOffline = () => {
      setIsOffline(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [socket]);

  useEffect(() => {
    activeChatUserRef.current = activeChatUser;
  }, [activeChatUser]);

  // Ensure client session ID exists
  const getOrGenerateSessionId = () => {
    let sid = localStorage.getItem('chatind_session_id');
    if (!sid) {
      sid = 'guest_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now();
      localStorage.setItem('chatind_session_id', sid);
    }
    return sid;
  };

  // Login handler
  const login = (profileData) => {
    setLoginError(null);
    const sessionId = getOrGenerateSessionId();
    const loginData = { ...profileData, sessionId };
    
    if (socket) {
      socket.emit('login', loginData);
    }
  };

  // Clean / Reset state on Logout
  const logout = (isAuto = false) => {
    // Clear inactivity check timers on logout
    setShowInactivityWarning(false);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);

    const sid = localStorage.getItem('chatind_session_id');
    if (socket && sid) {
      socket.emit('logout', { sessionId: sid });
      socket.disconnect();
    }

    localStorage.removeItem('chatind_user');
    localStorage.removeItem('chatind_session_id');

    setUser(null);
    setOnlineUsers([]);
    setMessages({});
    setActiveChatUser(null);
    setInbox([]);
    setHistory([]);

    if (isAuto) {
      setInactiveLoggedOut(true);
    }

    // Reconnect socket for next guest session
    const newSocket = io(SOCKET_URL, {
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 3000,
      transports: ['websocket', 'polling']
    });
    setSocket(newSocket);
  };

  // Trigger warning 30 seconds before auto-logout
  const triggerInactivityWarning = () => {
    setShowInactivityWarning(true);
    setInactivityWarningSeconds(30);

    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);

    let secondsLeft = 30;
    countdownIntervalRef.current = setInterval(() => {
      secondsLeft -= 1;
      setInactivityWarningSeconds(secondsLeft);

      if (secondsLeft <= 0) {
        clearInterval(countdownIntervalRef.current);
        console.log('⏰ Inactivity warning expired. Auto-logging out...');
        setShowInactivityWarning(false);
        logout(true);
      }
    }, 1000);
  };

  // Activity interaction reset timer (14.5 minutes check)
  const resetInactivityTimer = () => {
    if (showInactivityWarning) return; // Keep warning active, don't silent-reset on bg mouse moves

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);

    const storedUser = localStorage.getItem('chatind_user');
    if (!storedUser) return;

    timeoutRef.current = setTimeout(() => {
      triggerInactivityWarning();
    }, 14.5 * 60 * 1000); // 14 mins 30 secs warning threshold
  };

  // Keep session active (Stay Online)
  const keepSessionActive = () => {
    setShowInactivityWarning(false);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    resetInactivityTimer();
    
    // Send immediate activity ping
    const storedUser = localStorage.getItem('chatind_user');
    if (socket && storedUser) {
      socket.emit('activity_ping', { sessionId: JSON.parse(storedUser).sessionId });
    }
  };

  // Emit activity ping to server
  useEffect(() => {
    if (!socket || !user) return;
    
    const interval = setInterval(() => {
      socket.emit('activity_ping', { sessionId: user.sessionId });
    }, 30000); // ping every 30 seconds

    return () => clearInterval(interval);
  }, [socket, user]);

  // Bind Activity Event Listeners (Frontend Inactivity Auto-Logout)
  useEffect(() => {
    const resetEvents = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    
    const handleActivity = () => {
      resetInactivityTimer();
    };

    resetEvents.forEach(event => window.addEventListener(event, handleActivity));
    resetInactivityTimer(); // Start timer on mount

    return () => {
      resetEvents.forEach(event => window.removeEventListener(event, handleActivity));
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [user]); // Re-bind when user log state changes

  // Synchronize authentication / profile across multiple tabs
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === 'chatind_user') {
        if (!e.newValue) {
          // User logged out in another tab
          logout(false);
        } else {
          // User logged in / updated profile in another tab
          const parsed = JSON.parse(e.newValue);
          
          // Check if local copy is already identical to avoid loops (socketId is excluded from localStorage)
          if (user &&
              user.sessionId === parsed.sessionId &&
              user.username === parsed.username &&
              user.gender === parsed.gender &&
              user.age === parsed.age &&
              user.country === parsed.country &&
              user.state === parsed.state &&
              user.bio === parsed.bio) {
            return;
          }
          
          setUser(parsed);
          if (socket) {
            socket.emit('login', parsed);
          }
        }
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [socket, user]);

  // Initialize Socket Connection
  useEffect(() => {
    const newSocket = io(SOCKET_URL, {
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 3000,
      transports: ['websocket', 'polling']
    });
    setSocket(newSocket);

    // Try auto-restoring session on connection load
    const storedUser = localStorage.getItem('chatind_user');
    if (storedUser) {
      const parsedUser = JSON.parse(storedUser);
      newSocket.emit('login', parsedUser);
    }

    return () => newSocket.close();
  }, []);

  // Configure Core WebSocket Listeners & Connection Auto-recovery
  useEffect(() => {
    if (!socket) return;

    socket.on('connect', () => {
      console.log('Connected to socket gateway');
      setIsReconnecting(false);
      setIsOffline(false);
      const storedUser = localStorage.getItem('chatind_user');
      if (storedUser) {
        socket.emit('login', JSON.parse(storedUser));
      }
    });

    socket.on('disconnect', (reason) => {
      console.warn('Socket disconnected:', reason);
      setIsReconnecting(true);
      if (reason === 'io server disconnect') {
        socket.connect();
      }
    });

    socket.on('reconnect_attempt', () => {
      setIsReconnecting(true);
    });

    socket.on('reconnect', () => {
      setIsReconnecting(false);
      setIsOffline(false);
    });

    socket.on('login_success', (userData) => {
      console.log('Logged in successfully', userData);
      // Remove socketId when storing in localStorage to prevent feedback loop between multi-tab socket id differences
      const { socketId, ...cleanUserData } = userData;
      localStorage.setItem('chatind_user', JSON.stringify(cleanUserData));
      setUser(userData);
      setLoginError(null);
    });

    socket.on('login_error', ({ message }) => {
      console.warn('Login error:', message);
      setLoginError(message);
      setUser(null);
      localStorage.removeItem('chatind_user');
    });

    socket.on('online_users', (users) => {
      setOnlineUsers(users);
    });

    socket.on('auto_logout_timeout', () => {
      logout(true);
    });

    socket.on('private_message_receive', (msgPayload) => {
      // payload: { id, fromSessionId, fromUsername, toSessionId, msg, timestamp }
      const partnerSessionId = msgPayload.fromSessionId;
      const roomId = [msgPayload.fromSessionId, msgPayload.toSessionId].sort().join('_');

      setMessages((prev) => {
        const roomMsgs = prev[roomId] || [];
        return {
          ...prev,
          [roomId]: [...roomMsgs, msgPayload]
        };
      });

      // Update Inbox
      setInbox((prev) => {
        const exists = prev.find(item => item.sessionId === partnerSessionId);
        // Find partner details from onlineUsers or fetch from payload
        const partnerDetails = onlineUsers.find(u => u.sessionId === partnerSessionId) || {
          sessionId: partnerSessionId,
          username: msgPayload.fromUsername,
          gender: 'Unknown',
          age: '??',
          country: 'Unknown'
        };

        if (exists) {
          // Increment unread if chat window is not active
          const isActivelyChatting = activeChatUserRef.current && activeChatUserRef.current.sessionId === partnerSessionId;
          const updated = prev.map(item => {
            if (item.sessionId === partnerSessionId) {
              return {
                ...item,
                unread: isActivelyChatting ? 0 : (item.unread || 0) + 1,
                lastMessage: msgPayload.msg,
                timestamp: msgPayload.timestamp
              };
            }
            return item;
          });
          // Sort by last message timestamp (descending)
          return updated.sort((a, b) => b.timestamp - a.timestamp);
        } else {
          const isActivelyChatting = activeChatUserRef.current && activeChatUserRef.current.sessionId === partnerSessionId;
          const newThread = {
            ...partnerDetails,
            unread: isActivelyChatting ? 0 : 1,
            lastMessage: msgPayload.msg,
            timestamp: msgPayload.timestamp
          };
          return [newThread, ...prev];
        }
      });

      // Populate history if not already there
      setHistory((prev) => {
        const exists = prev.find(item => item.sessionId === partnerSessionId);
        if (!exists) {
          const partnerDetails = onlineUsers.find(u => u.sessionId === partnerSessionId) || {
            sessionId: partnerSessionId,
            username: msgPayload.fromUsername,
            gender: 'Unknown'
          };
          return [partnerDetails, ...prev];
        }
        return prev;
      });
    });

    socket.on('message_ack', ({ id }) => {
      // Message acknowledged by server
    });

    socket.on('chat_history', ({ toSessionId, history: logs }) => {
      if (!user) return;
      const roomId = [user.sessionId, toSessionId].sort().join('_');
      setMessages(prev => ({
        ...prev,
        [roomId]: logs
      }));
    });

    socket.on('user_logged_out', ({ sessionId }) => {
      // Mark active user as offline if we were talking to them
      if (activeChatUserRef.current && activeChatUserRef.current.sessionId === sessionId) {
        setActiveChatUser(prev => prev ? { ...prev, isOffline: true } : null);
      }
      // Remove from inbox
      setInbox(prev => prev.filter(item => item.sessionId !== sessionId));
      // Remove from history
      setHistory(prev => prev.filter(item => item.sessionId !== sessionId));
    });

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('reconnect_attempt');
      socket.off('reconnect');
      socket.off('login_success');
      socket.off('online_users');
      socket.off('auto_logout_timeout');
      socket.off('private_message_receive');
      socket.off('message_ack');
      socket.off('chat_history');
      socket.off('user_logged_out');
    };
  }, [socket, user, onlineUsers]);

  // Send a private message
  const sendMessage = (toSessionId, text) => {
    if (!socket || !user || !text.trim()) return;

    const msgId = 'msg_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now();
    const sortedIds = [user.sessionId, toSessionId].sort();
    const roomId = `${sortedIds[0]}_${sortedIds[1]}`;

    const payload = {
      id: msgId,
      fromSessionId: user.sessionId,
      toSessionId,
      msg: text,
      timestamp: Date.now()
    };

    // Emit socket event
    socket.emit('private_message', payload);

    // Optimistic UI updates
    setMessages(prev => {
      const roomMsgs = prev[roomId] || [];
      return {
        ...prev,
        [roomId]: [...roomMsgs, { ...payload, fromUsername: user.username }]
      };
    });

    // Update Inbox thread lastMsg
    setInbox(prev => {
      const partner = prev.find(item => item.sessionId === toSessionId);
      const partnerDetails = onlineUsers.find(u => u.sessionId === toSessionId) || {
        sessionId: toSessionId,
        username: activeChatUser?.username || 'Partner',
        gender: 'Unknown'
      };

      if (partner) {
        const updated = prev.map(item => {
          if (item.sessionId === toSessionId) {
            return {
              ...item,
              lastMessage: text,
              timestamp: payload.timestamp
            };
          }
          return item;
        });
        return updated.sort((a, b) => b.timestamp - a.timestamp);
      } else {
        // Do not add to inbox if we are the ones starting the chat and they haven't replied yet
        return prev;
      }
    });

    // Populate history if not already there
    setHistory((prev) => {
      const exists = prev.find(item => item.sessionId === toSessionId);
      if (!exists) {
        const partnerDetails = onlineUsers.find(u => u.sessionId === toSessionId) || {
          sessionId: toSessionId,
          username: activeChatUser?.username || 'Partner',
          gender: 'Unknown'
        };
        return [partnerDetails, ...prev];
      }
      return prev;
    });
  };

  // Open Chat thread with a user
  const selectChat = (partner) => {
    setActiveChatUser(partner);
    if (socket && user) {
      socket.emit('request_history', {
        fromSessionId: user.sessionId,
        toSessionId: partner.sessionId
      });

      // Clear Inbox notifications
      setInbox(prev => prev.map(item => {
        if (item.sessionId === partner.sessionId) {
          return { ...item, unread: 0 };
        }
        return item;
      }));
    }
  };

  return (
    <SocketContext.Provider value={{
      socket,
      isOffline,
      isReconnecting,
      user,
      onlineUsers,
      messages,
      activeChatUser,
      inbox,
      history,
      inactiveLoggedOut,
      loginError,
      login,
      logout,
      sendMessage,
      selectChat,
      setActiveChatUser,
      resetInactivityTimer,
      showInactivityWarning,
      inactivityWarningSeconds,
      keepSessionActive
    }}>
      {(isOffline || isReconnecting) && (
        <div className="fixed top-0 left-0 right-0 z-[100] bg-amber-600/90 backdrop-blur-md text-white text-xs font-semibold px-4 py-2 text-center flex items-center justify-center gap-2 shadow-lg animate-pulse">
          <span>⚡ {isOffline ? 'Offline Mode — Static UI loaded from local cache' : 'Slow Network — Reconnecting to ChatInd gateway...'}</span>
        </div>
      )}
      {children}
    </SocketContext.Provider>
  );
};

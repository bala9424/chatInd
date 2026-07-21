import React, { useState, useEffect, useRef } from 'react';
import { useSocket } from '../context/SocketContext';
import {
  Users, Mail, Clock, LogOut, Send, Smile, UserCheck,
  MapPin, Heart, Shield, RefreshCw, X, SlidersHorizontal, Edit2, ArrowLeft, User
} from 'lucide-react';

import { COUNTRIES } from '../utils/countries';
const FILTER_COUNTRIES = ['All', ...COUNTRIES];
const MAX_MSG_LENGTH = 600;

export default function Dashboard() {
  const {
    user,
    onlineUsers,
    messages,
    activeChatUser,
    inbox,
    history,
    sendMessage,
    selectChat,
    logout,
    setActiveChatUser,
    socket,
    showInactivityWarning,
    inactivityWarningSeconds,
    keepSessionActive
  } = useSocket();

  const [activeTab, setActiveTab] = useState('online'); // online, inbox, history
  const [inputText, setInputText] = useState('');

  // Dynamic Viewport Syncing for physical mobile devices (anchors keyboard & header)
  useEffect(() => {
    const handleViewportChange = () => {
      const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      document.documentElement.style.setProperty('--vh', `${vh}px`);
    };

    window.visualViewport?.addEventListener('resize', handleViewportChange);
    window.visualViewport?.addEventListener('scroll', handleViewportChange);
    window.addEventListener('resize', handleViewportChange);
    
    // Initial call
    handleViewportChange();

    return () => {
      window.visualViewport?.removeEventListener('resize', handleViewportChange);
      window.visualViewport?.removeEventListener('scroll', handleViewportChange);
      window.removeEventListener('resize', handleViewportChange);
    };
  }, []);

  // Filtering States
  const [genderFilter, setGenderFilter] = useState('All');
  const [countryFilter, setCountryFilter] = useState('All');
  const [sidebarCountrySearch, setSidebarCountrySearch] = useState('');
  const [showSidebarCountryDropdown, setShowSidebarCountryDropdown] = useState(false);
  const [ageMin, setAgeMin] = useState('18');
  const [ageMax, setAgeMax] = useState('99');
  const [filteredUsers, setFilteredUsers] = useState([]);
  const [showFilters, setShowFilters] = useState(false);

  const isFilterActive = genderFilter !== 'All' || countryFilter !== 'All' || ageMin !== '18' || ageMax !== '99';

  // Draft Filtering States (for non-instant Apply/Clear behaviour)
  const [draftGender, setDraftGender] = useState('All');
  const [draftCountry, setDraftCountry] = useState('All');
  const [draftAgeMin, setDraftAgeMin] = useState('18');
  const [draftAgeMax, setDraftAgeMax] = useState('99');
  const [isLoadingUsers, setIsLoadingUsers] = useState(true);

  // Profile Form States
  const [showProfileDrawer, setShowProfileDrawer] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [spamWarning, setSpamWarning] = useState('');
  const [profileType, setProfileType] = useState('self'); // self, partner

  const [editCountry, setEditCountry] = useState('');
  const [drawerCountrySearch, setDrawerCountrySearch] = useState('');
  const [showDrawerCountryDropdown, setShowDrawerCountryDropdown] = useState(false);
  const [editState, setEditState] = useState('');
  const [visibleCount, setVisibleCount] = useState(20);

  const chatEndRef = useRef(null);
  const prevFiltersRef = useRef({
    gender: genderFilter,
    country: countryFilter,
    ageMin: ageMin,
    ageMax: ageMax
  });

  // Auto-scroll chats to bottom
  const getRoomId = () => {
    if (!user || !activeChatUser) return '';
    return [user.sessionId, activeChatUser.sessionId].sort().join('_');
  };

  const activeMessages = messages[getRoomId()] || [];

  // Reset limit when target participant changes
  useEffect(() => {
    setVisibleCount(20);
    setTimeout(() => {
      chatEndRef.current?.scrollIntoView({ behavior: 'auto' });
    }, 50);
  }, [activeChatUser]);

  // Smooth scroll when new active message arrives
  const prevMsgLength = useRef(activeMessages.length);
  useEffect(() => {
    if (activeMessages.length > prevMsgLength.current) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
    prevMsgLength.current = activeMessages.length;
  }, [activeMessages]);

  const handleChatScroll = (e) => {
    const element = e.currentTarget;
    if (element.scrollTop === 0 && activeMessages.length > visibleCount) {
      const prevScrollHeight = element.scrollHeight;
      setVisibleCount(prev => Math.min(prev + 20, activeMessages.length));

      // Keep scroll position relative post UI updates
      setTimeout(() => {
        element.scrollTop = element.scrollHeight - prevScrollHeight;
      }, 0);
    }
  };

  // Request filtered users list
  const applyFilters = () => {
    if (!socket || !user) return;

    // Check if any actual filter changed (not tab switch or online users count)
    const filtersChanged =
      prevFiltersRef.current.gender !== genderFilter ||
      prevFiltersRef.current.country !== countryFilter ||
      prevFiltersRef.current.ageMin !== ageMin ||
      prevFiltersRef.current.ageMax !== ageMax;

    // Show loader only on first load (when list is empty) or when filters actually changed
    if (filteredUsers.length === 0 || filtersChanged) {
      setIsLoadingUsers(true);
    }

    // Update ref
    prevFiltersRef.current = {
      gender: genderFilter,
      country: countryFilter,
      ageMin: ageMin,
      ageMax: ageMax
    };

    socket.emit('fetch_filtered_users', {
      gender: genderFilter,
      country: countryFilter,
      ageMin: parseInt(ageMin),
      ageMax: parseInt(ageMax),
    });
  };

  const handleApplyFilters = () => {
    setGenderFilter(draftGender);
    setCountryFilter(draftCountry);
    setAgeMin(draftAgeMin);
    setAgeMax(draftAgeMax);
    setShowFilters(false);
  };

  const handleClearFilters = () => {
    setDraftGender('All');
    setDraftCountry('All');
    setDraftAgeMin('18');
    setDraftAgeMax('99');
    
    setGenderFilter('All');
    setCountryFilter('All');
    setAgeMin('18');
    setAgeMax('99');
    setShowFilters(false);
  };

  useEffect(() => {
    if (activeTab === 'online') {
      applyFilters();
    }
  }, [genderFilter, countryFilter, ageMin, ageMax, activeTab, onlineUsers, socket]);

  useEffect(() => {
    if (!socket) return;

    socket.on('filtered_users_list', (users) => {
      setFilteredUsers(users);
      setIsLoadingUsers(false);
    });

    return () => {
      socket.off('filtered_users_list');
    };
  }, [socket]);

  const handleSend = (e) => {
    e.preventDefault();
    if (!inputText.trim() || !activeChatUser) return;

    // Anti-spam check: First 4 messages limit until partner replies once
    const partnerMessages = activeMessages.filter(m => m.fromSessionId === activeChatUser.sessionId);
    const selfMessagesCount = activeMessages.filter(m => m.fromSessionId === user.sessionId).length;

    if (partnerMessages.length === 0 && selfMessagesCount >= 4) {
      setSpamWarning("Anti-Spam: You cannot send more than 4 initial messages until your partner replies.");
      setTimeout(() => setSpamWarning(''), 6000);
      return;
    }

    sendMessage(activeChatUser.sessionId, inputText);
    setInputText('');
  };

  // Open profile details helper
  const openProfile = (type, targetUser) => {
    setProfileType(type);
    if (type === 'partner') {
      // Show static description
    } else {
      // Load current self profile details to editable states
      setEditCountry(user.country || 'India');
      setEditState(user.state || '');
    }
    setShowProfileDrawer(true);
  };

  const saveProfile = () => {
    if (!editCountry) return;

    const details = { country: editCountry, state: editState.trim() };

    // Update frontend user properties dynamically
    Object.assign(user, details);

    // Send updated user object to server so other users see new data
    if (socket) {
      socket.emit('login', {
        ...user,
        ...details
      });
    }

    // Set filter to newly saved location immediately
    setCountryFilter(editCountry);

    setShowProfileDrawer(false);
  };

  // Sort matched active users prioritizing same country and region matching
  const getSortedUsers = () => {
    if (!user) return [];

    // Filter out our self-user from list using sessionId
    const listWithoutSelf = filteredUsers.filter(u => u.sessionId !== user.sessionId);

    return [...listWithoutSelf].sort((a, b) => {
      // Exact country matching
      const aCountryMatch = a.country === user.country;
      const bCountryMatch = b.country === user.country;
      if (aCountryMatch && !bCountryMatch) return -1;
      if (!aCountryMatch && bCountryMatch) return 1;

      // Exact state/region matching (within matches of the same country)
      if (aCountryMatch && bCountryMatch && user.state) {
        const aStateMatch = a.state?.toLowerCase() === user.state.toLowerCase();
        const bStateMatch = b.state?.toLowerCase() === user.state.toLowerCase();
        if (aStateMatch && !bStateMatch) return -1;
        if (!aStateMatch && bStateMatch) return 1;
      }
      return 0;
    });
  };

  // Render individual user rows
  const renderUserRow = (u, isClickable = true) => {
    const isFemale = u.gender === 'Female';
    const avatarBg = isFemale ? 'bg-pink-500/10 border-pink-500/30' : 'bg-blue-500/10 border-blue-500/30';
    const textBadge = isFemale ? 'text-pink-300' : 'text-blue-300';

    return (
      <div
        key={u.sessionId}
        onClick={() => isClickable && selectChat(u)}
        className={`flex items-center gap-3 p-3.5 my-1.5 rounded-xl border border-slate-800/40 bg-slate-900/30 hover:bg-purple-950/20 hover:border-purple-500/20 transition-all duration-200 cursor-pointer ${activeChatUser?.sessionId === u.sessionId ? 'bg-purple-950/30 border-purple-500/40' : ''
          }`}
      >
        <div className={`w-11 h-11 rounded-full border flex items-center justify-center font-bold text-lg select-none ${avatarBg} relative`}>
          {u.username[0].toUpperCase()}
          <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-slate-950"></span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex justify-between items-center mb-0.5">
            <span className="font-semibold text-sm text-slate-100 truncate">{u.username}</span>
            <span className="text-[10px] text-slate-400 font-medium">{u.country}</span>
          </div>
          <p className="text-xs text-slate-400 truncate flex items-center gap-1.5 font-medium">
            <span className={textBadge}>{u.gender === 'Female' ? '♀' : '♂'} {u.age} Yrs</span>
            {u.state && <span className="text-slate-600">•</span>}
            <span className="truncate">{u.state || u.bio || 'Hello, I\'m new here!'}</span>
          </p>
        </div>
      </div>
    );
  };

  return (
    <div 
      className="w-full flex bg-slate-950 text-slate-100 overflow-hidden relative font-sans"
      style={{ height: 'var(--vh, 100dvh)' }}
    >

      {/* 1. LEFT SIDEBAR (Hidden on mobile if a chat is active) */}
      <aside className={`w-full md:w-[380px] border-r border-slate-800/60 bg-slate-900/20 flex flex-col h-full shrink-0 z-10 backdrop-blur-md ${activeChatUser ? 'hidden md:flex' : 'flex'}`}>

        {/* User own profile header */}
        <div className="p-4 border-b border-slate-800/60 flex items-center justify-between gap-3 bg-slate-900/10">
          <div className="flex items-center gap-2.5">
            <div
              onClick={() => openProfile('self')}
              className={`w-10 h-10 rounded-full flex items-center justify-center font-bold border cursor-pointer select-none transition-transform hover:scale-105 ${user.gender === 'Female' ? 'bg-pink-500/10 border-pink-500/30' : 'bg-blue-500/10 border-blue-500/30'
                }`}
            >
              {user.username[0].toUpperCase()}
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-xs truncate flex items-center gap-1 text-slate-200">
                {user.username}
                <span className="text-[10px] font-normal text-slate-500 uppercase tracking-widest">({user.gender})</span>
              </h3>
              <p className="text-[11px] text-purple-400 font-medium flex items-center gap-1">
                <MapPin className="w-3 h-3" /> {user.country}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 relative">
            <button
              onClick={() => openProfile('self')}
              title="Edit Profile"
              className="p-2 text-slate-400 hover:text-purple-400 hover:bg-slate-800/30 rounded-lg transition-colors cursor-pointer"
            >
              <Edit2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setShowLogoutConfirm(true)}
              className="p-2 text-slate-400 hover:text-red-400 hover:bg-slate-800/30 rounded-lg transition-colors cursor-pointer"
              title="Logout"
            >
              <LogOut className="w-4.5 h-4.5" />
            </button>

            {/* Logout Confirmation Popover */}
            {showLogoutConfirm && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowLogoutConfirm(false)}
                />
                <div className="absolute right-0 top-11 z-50 w-44 p-3 rounded-xl border border-slate-800/80 bg-slate-950/95 backdrop-blur-md shadow-2xl">
                  <p className="text-[10px] font-bold text-slate-350 mb-2.5 text-center uppercase tracking-wider">Log out session?</p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setShowLogoutConfirm(false);
                        logout(false);
                      }}
                      className="flex-1 bg-red-650 hover:bg-red-500 text-white text-[10px] font-bold py-1.5 rounded-lg transition-colors cursor-pointer"
                    >
                      Logout
                    </button>
                    <button
                      onClick={() => setShowLogoutConfirm(false)}
                      className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold py-1.5 rounded-lg transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Tab switch buttons */}
        <div className="grid grid-cols-3 border-b border-slate-800/60 bg-slate-900/10">
          <button
            onClick={() => setActiveTab('online')}
            className={`py-3 flex flex-col items-center gap-1 text-slate-400 hover:text-slate-200 border-b-2 text-xs font-bold transition-all duration-200 cursor-pointer ${activeTab === 'online' ? 'border-purple-500 text-purple-400 bg-purple-500/5' : 'border-transparent'
              }`}
          >
            <Users className="w-4 h-4" />
            Online ({filteredUsers.length})
          </button>
          <button
            onClick={() => setActiveTab('inbox')}
            className={`py-3 flex flex-col items-center gap-1 text-slate-400 hover:text-slate-200 border-b-2 text-xs font-bold transition-all duration-200 cursor-pointer relative ${activeTab === 'inbox' ? 'border-purple-500 text-purple-400 bg-purple-500/5' : 'border-transparent'
              }`}
          >
            <Mail className="w-4 h-4" />
            Inbox
            {inbox.reduce((acc, curr) => acc + (curr.unread || 0), 0) > 0 && (
              <span className="absolute top-2.5 right-6 w-4.5 h-4.5 bg-red-500 text-[10px] text-white font-extrabold rounded-full flex items-center justify-center animate-pulse scale-90">
                {inbox.reduce((acc, curr) => acc + (curr.unread || 0), 0)}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`py-3 flex flex-col items-center gap-1 text-slate-400 hover:text-slate-200 border-b-2 text-xs font-bold transition-all duration-200 cursor-pointer ${activeTab === 'history' ? 'border-purple-500 text-purple-400 bg-purple-500/5' : 'border-transparent'
              }`}
          >
            <Clock className="w-4 h-4" />
            History ({history.length})
          </button>
        </div>

        {/* Dynamic content wrapper */}
        <div className="flex-1 overflow-y-auto px-3 py-2 scroll-smooth">

          {/* TAB 1: ONLINE USERS */}
          {activeTab === 'online' && (
            <div className="relative">
              {/* Filter toggle bar */}
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">Active Filters</span>
                <div className="flex items-center gap-1.5">
                  {isFilterActive && (
                    <button
                      onClick={handleClearFilters}
                      title="Clear Active Filters"
                      className="text-xs p-1 px-2 rounded-lg border border-red-950/45 bg-red-950/15 hover:bg-red-500/10 text-red-400 hover:border-red-500/30 transition-all duration-200 cursor-pointer flex items-center gap-1"
                    >
                      <X className="w-3 h-3" />
                      <span className="text-[10px] font-semibold">Clear</span>
                    </button>
                  )}
                  <button
                    onClick={() => {
                      if (!showFilters) {
                        setDraftGender(genderFilter);
                        setDraftCountry(countryFilter);
                        setDraftAgeMin(ageMin);
                        setDraftAgeMax(ageMax);
                      }
                      setShowFilters(!showFilters);
                    }}
                    className={`text-xs gap-1.5 flex items-center font-bold px-2.5 py-1 rounded-lg border transition-colors cursor-pointer relative ${showFilters ? 'bg-purple-650/20 text-purple-300 border-purple-550' : 'bg-slate-950/40 text-slate-400 border-slate-800'
                      }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" /> Filters
                    {isFilterActive && (
                      <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-green-500 rounded-full border border-slate-900 animate-pulse" />
                    )}
                  </button>
                </div>
              </div>

              {/* Collapsible filters box */}
              {showFilters && (
                <div className="absolute left-0 right-0 top-9 mx-0.5 p-3.5 bg-slate-900 border border-slate-800 rounded-xl space-y-3 z-50 shadow-2xl animate-fadeIn">
                  {/* Gender Filter */}
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Gender</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {['All', 'Male', 'Female'].map(g => (
                        <button
                          key={g}
                          onClick={() => setDraftGender(g)}
                          className={`text-xs py-1 px-2.5 rounded-lg border font-semibold transition-colors cursor-pointer ${draftGender === g
                              ? 'bg-purple-600/20 text-purple-300 border-purple-500'
                              : 'bg-slate-900/40 text-slate-400 border-slate-800'
                            }`}
                        >
                          {g}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Country Filter */}
                  <div className="relative">
                    <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Country</label>

                    {showSidebarCountryDropdown && (
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setShowSidebarCountryDropdown(false)}
                      />
                    )}

                    <div
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg py-1 px-2.5 text-xs text-slate-200 flex items-center justify-between cursor-pointer relative z-50 focus-within:border-purple-550"
                      onClick={() => setShowSidebarCountryDropdown(true)}
                    >
                      <input
                        type="text"
                        placeholder="Search country..."
                        value={showSidebarCountryDropdown ? sidebarCountrySearch : draftCountry}
                        onChange={(e) => setSidebarCountrySearch(e.target.value)}
                        onFocus={() => setShowSidebarCountryDropdown(true)}
                        className="bg-transparent w-full text-xs text-slate-100 placeholder-slate-650 focus:outline-none"
                      />
                      <span className="text-slate-500 text-[8px]">▼</span>
                    </div>

                    {showSidebarCountryDropdown && (
                      <div className="absolute left-0 right-0 mt-1 bg-slate-900 border border-slate-800 rounded-lg max-h-48 overflow-y-auto z-50 shadow-2xl scrollbar-thin divide-y divide-slate-850/80 animate-fadeIn">
                        {(() => {
                          const matches = FILTER_COUNTRIES.filter(c =>
                            c.toLowerCase().includes(sidebarCountrySearch.toLowerCase())
                          );
                          if (matches.length === 0) {
                            return <div className="p-2 text-[10px] text-slate-500 bg-slate-900">No countries found</div>;
                          }
                          return matches.map(c => (
                            <div
                              key={c}
                              onClick={() => {
                                setDraftCountry(c);
                                setSidebarCountrySearch('');
                                setShowSidebarCountryDropdown(false);
                              }}
                              className={`p-2 text-[11px] text-slate-350 hover:bg-purple-950/40 hover:text-purple-305 bg-slate-900 cursor-pointer ${draftCountry === c ? 'bg-purple-950/20 text-purple-300 font-semibold' : ''
                                 }`}
                            >
                              {c}
                            </div>
                          ));
                        })()}
                      </div>
                    )}
                  </div>

                  {/* Age Filters */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Min Age</label>
                      <input
                        type="number"
                        min="18"
                        max="99"
                        value={draftAgeMin}
                        onChange={(e) => setDraftAgeMin(e.target.value)}
                        className="w-full bg-slate-990 border border-slate-800 rounded-lg py-1 px-2.5 text-xs focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Max Age</label>
                      <input
                        type="number"
                        min="18"
                        max="99"
                        value={draftAgeMax}
                        onChange={(e) => setDraftAgeMax(e.target.value)}
                        className="w-full bg-slate-990 border border-slate-800 rounded-lg py-1 px-2.5 text-xs focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Apply & Clear buttons */}
                  <div className="flex gap-2 pt-1.5 border-t border-slate-800/50">
                    <button
                      onClick={handleClearFilters}
                      className="flex-1 py-1.5 bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-slate-700 text-slate-300 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                    >
                      Clear All
                    </button>
                    <button
                      onClick={handleApplyFilters}
                      className="flex-1 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-bold transition-all shadow-md hover:shadow-purple-500/10 cursor-pointer"
                    >
                      Apply Filters
                    </button>
                  </div>
                </div>
              )}

              {/* Render Search Results online list */}
              {isLoadingUsers ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3 text-slate-500 text-xs font-semibold">
                  <RefreshCw className="w-5 h-5 animate-spin text-purple-400" />
                  <span>Searching for matching users...</span>
                </div>
              ) : getSortedUsers().length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500 font-medium">
                  🔍 No active matching users found.
                </div>
              ) : (
                getSortedUsers().map(u => renderUserRow(u, true))
              )}
            </div>
          )}

          {/* TAB 2: INBOX */}
          {activeTab === 'inbox' && (
            <div>
              {inbox.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500 font-medium">
                  📥 Your inbox is empty. Start a conversation!
                </div>
              ) : (
                inbox.map(item => {
                  const isFemale = item.gender === 'Female';
                  const avatarBg = isFemale ? 'bg-pink-500/10 border-pink-500/30' : 'bg-blue-500/10 border-blue-500/30';

                  return (
                    <div
                      key={item.sessionId}
                      onClick={() => selectChat(item)}
                      className={`flex items-center gap-3 p-3.5 my-1.5 rounded-xl border border-slate-800/40 bg-slate-900/30 hover:bg-purple-950/20 hover:border-purple-500/20 transition-all duration-200 cursor-pointer relative ${activeChatUser?.sessionId === item.sessionId ? 'bg-purple-950/30 border-purple-500/40' : ''
                        }`}
                    >
                      <div className={`w-11 h-11 rounded-full border flex items-center justify-center font-bold text-lg select-none ${avatarBg}`}>
                        {item.username[0].toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-center mb-0.5">
                          <span className="font-semibold text-sm text-slate-100 truncate">{item.username}</span>
                          <span className="text-[9px] text-slate-500 font-medium">
                            {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-xs text-slate-350 truncate pr-5 font-medium">
                          {item.lastMessage}
                        </p>
                      </div>
                      {item.unread > 0 && (
                        <span className="absolute right-4 bottom-4 w-5 h-5 bg-purple-650 text-[10px] text-white font-extrabold rounded-full flex items-center justify-center shadow-lg shadow-purple-500/20">
                          {item.unread}
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 3: HISTORY */}
          {activeTab === 'history' && (
            <div>
              {history.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500 font-medium">
                  🕒 No recent discussions logged.
                </div>
              ) : (
                history.map(item => renderUserRow(item, true))
              )}
            </div>
          )}
        </div>
      </aside>

      {/* 2. RIGHT CHAT WINDOW (Hidden on mobile unless a chat is active) */}
      <main className={`flex-1 min-w-0 flex-col h-full bg-radial from-slate-900/80 via-slate-950 to-black relative ${activeChatUser ? 'flex' : 'hidden md:flex'}`}>

        {activeChatUser ? (
          <div className="flex flex-col h-full">
            {/* Active partner header */}
            <div className="p-4 border-b border-slate-800/60 bg-slate-900/10 flex justify-between items-center shrink-0 backdrop-blur-md">
              <div
                className="flex items-center gap-3 cursor-pointer"
                onClick={() => openProfile('partner', activeChatUser)}
              >
                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold border select-none ${activeChatUser.gender === 'Female' ? 'bg-pink-500/10 border-pink-500/30' : 'bg-blue-500/10 border-blue-500/30'
                  }`}>
                  {activeChatUser.username[0].toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-sm text-slate-200 flex items-center gap-1.5 flex-wrap min-w-0">
                    <span className="truncate max-w-[120px] sm:max-w-[180px] inline-block">{activeChatUser.username}</span>
                    <span className="text-[10px] font-normal text-slate-500 shrink-0">Gender: {activeChatUser.gender} • Age: {activeChatUser.age}</span>
                  </h3>
                  <p className="text-xs text-purple-400 font-semibold flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 shrink-0" /> <span className="truncate max-w-[150px] inline-block">{activeChatUser.country}</span>
                    {activeChatUser.state && <span className="text-slate-500 truncate max-w-[100px] inline-block">• {activeChatUser.state}</span>}
                    {activeChatUser.isOffline && <span className="text-red-400 ml-2 font-bold uppercase text-[9px] tracking-wide animate-pulse inline-block shrink-0">• Left Conversation</span>}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => openProfile('partner', activeChatUser)}
                  className="p-2 md:px-3.5 md:py-1.5 rounded-lg border border-slate-850 bg-slate-900/30 text-xs font-bold hover:border-purple-550 transition-colors shadow-sm cursor-pointer flex items-center justify-center gap-1.5"
                  title="View Profile"
                >
                  <User className="w-4.5 h-4.5 text-slate-400 group-hover:text-purple-400" />
                  <span className="hidden md:inline">View Profile</span>
                </button>
                {/* Back button (Only visible on mobile keys) */}
                <button
                  onClick={() => setActiveChatUser(null)}
                  className="md:hidden p-2 text-slate-400 hover:text-slate-200 rounded-lg transition-colors cursor-pointer flex items-center gap-1 mr-1"
                  title="Back to Online Users"
                >
                  <ArrowLeft className="w-5 h-5" />
                  <span className="text-xs font-bold">Back</span>
                </button>
                <button
                  onClick={() => setActiveChatUser(null)}
                  className="hidden md:block p-2 text-slate-400 hover:text-slate-200 rounded-lg transition-colors cursor-pointer"
                  title="Close Convo"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            {/* Chat Messages Log Panel */}
            <div
              onScroll={handleChatScroll}
              className="flex-1 overflow-y-auto p-4 space-y-3.5"
            >
              {activeMessages.length > visibleCount && (
                <div className="text-center py-2 text-[10px] text-purple-450 font-extrabold uppercase tracking-widest animate-pulse">
                  ↑ Scroll up to load older messages ({activeMessages.length - visibleCount} remaining)
                </div>
              )}

              <div className="block py-4 border-b border-dashed border-slate-900 text-center max-w-sm mx-auto">
                <p className="text-[10px] font-bold text-purple-450 uppercase tracking-widest mb-1">🛡️ ChatInd Guard</p>
                <p className="text-[11px] text-slate-400 font-medium">Keep conversation anonymous. Do not share personal emails, phone numbers, or passwords.</p>
              </div>

              {activeMessages.slice(-visibleCount).map((msg, idx) => {
                const isSelf = msg.fromSessionId === user.sessionId;

                return (
                  <div key={msg.id || idx} className={`flex ${isSelf ? 'justify-end' : 'justify-start'}`}>
                    <div className="max-w-[55%]">
                      <div className="flex items-center gap-1.5 mb-1 px-1 justify-between text-[10px] text-slate-500 font-semibold">
                        <span>{isSelf ? 'You' : msg.fromUsername}</span>
                        <span>
                          {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div className={`p-3 rounded-2xl text-sm font-medium shadow-md leading-relaxed whitespace-pre-wrap break-words ${isSelf
                          ? 'bg-purple-600 text-slate-100 rounded-tr-none'
                          : 'bg-slate-900 border border-slate-800/80 text-slate-200 rounded-tl-none'
                        }`}>
                        {msg.msg}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={chatEndRef}></div>
            </div>

            {/* Bottom Bar TextInput Panel */}
            <form onSubmit={handleSend} className="p-4 border-t border-slate-800/60 bg-slate-900/10 backdrop-blur-md shrink-0">
              {spamWarning && (
                <div className="mb-3.5 p-2 px-3 bg-red-950/40 border border-red-900/40 rounded-lg text-red-300 text-xs font-semibold flex items-center gap-2 animate-bounce">
                  <span>⚠️</span> {spamWarning}
                </div>
              )}
              <div className="flex items-center gap-3 w-full">
                <div className="flex-1 relative flex items-center">
                  <input
                    type="text"
                    maxLength={MAX_MSG_LENGTH}
                    disabled={activeChatUser.isOffline}
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder={activeChatUser.isOffline ? "Stranger has logged out. Close this chat." : "Type a message anonymously..."}
                    className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700/80 rounded-xl pl-4 pr-16 py-3 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-purple-500 transition-all font-medium text-sm disabled:opacity-50"
                  />
                  {inputText.length > 0 && (
                    <span className={`absolute right-4 text-xs font-semibold select-none ${inputText.length >= MAX_MSG_LENGTH - 100
                        ? 'text-red-400 font-bold animate-pulse'
                        : 'text-slate-500'
                      }`}>
                      {MAX_MSG_LENGTH - inputText.length}
                    </span>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={activeChatUser.isOffline || !inputText.trim() || inputText.length > MAX_MSG_LENGTH}
                  className="p-3 bg-purple-600 hover:bg-purple-500 text-white rounded-xl shadow-lg hover:shadow-purple-500/20 active:translate-y-[1px] transition-all duration-150 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </form>
          </div>
        ) : (
          /* Landing greeting card when no active chats */
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-lg mx-auto">
            <div className="w-20 h-20 bg-purple-950/20 border border-purple-500/20 rounded-3xl flex items-center justify-center shadow-lg shadow-purple-500/5 mb-6">
              <Shield className="w-10 h-10 text-purple-400" />
            </div>
            <h2 className="text-3xl font-extrabold text-slate-100 mb-2.5">Chat anonymously</h2>
            <p className="text-slate-400 font-medium text-sm leading-relaxed mb-6">
              Meet new friends dynamically across the globes. No logs, no emails, no database records. Select any active guest user from the online list to start chatting instantly.
            </p>
            <div className="grid grid-cols-2 gap-4 w-full">
              <div className="p-4 bg-slate-900/40 border border-slate-800/60 rounded-2xl flex flex-col items-center">
                <Users className="w-5 h-5 text-indigo-400 mb-1.5" />
                <h4 className="font-bold text-xs text-slate-350 uppercase mb-1">Strict Privacy</h4>
                <p className="text-[11px] text-slate-500 text-center font-medium">Session, inbox, and history logs are completely wiped on logout.</p>
              </div>
              <div className="p-4 bg-slate-900/40 border border-slate-800/60 rounded-2xl flex flex-col items-center">
                <Clock className="w-5 h-5 text-pink-400 mb-1.5" />
                <h4 className="font-bold text-xs text-slate-350 uppercase mb-1">Auto Idle Kick</h4>
                <p className="text-[11px] text-slate-500 text-center font-medium">Inactivity for 15 straight minutes auto-logs you out cleanly.</p>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* 3. PROFILE DETAILS DRAWER OVERLAY */}
      {showProfileDrawer && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50 flex justify-end animate-fadeIn">
          <div className="w-full sm:w-[380px] bg-slate-905 h-full border-l border-slate-800 p-6 flex flex-col justify-between shadow-2xl animate-slideLeft">

            <div>
              <div className="flex justify-between items-center mb-6">
                <h3 className="font-extrabold text-lg text-slate-200">
                  {profileType === 'self' ? 'Custom Profile Details' : `${activeChatUser.username}'s Details`}
                </h3>
                <button
                  onClick={() => setShowProfileDrawer(false)}
                  className="p-1 hover:bg-slate-850 rounded-lg text-slate-400 cursor-pointer"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {profileType === 'self' ? (
                /* EDIT SELF PROFILE FORM */
                <form className="space-y-4 text-xs font-semibold text-slate-350 uppercase tracking-wider">
                  <div className="relative">
                    <label className="block mb-1.5">Country</label>

                    {showDrawerCountryDropdown && (
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setShowDrawerCountryDropdown(false)}
                      />
                    )}

                    <div
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg py-2.5 px-4 text-slate-300 text-xs focus-within:border-purple-500 flex items-center justify-between cursor-pointer relative z-50 font-medium"
                      onClick={() => setShowDrawerCountryDropdown(true)}
                    >
                      <input
                        type="text"
                        placeholder="Search country..."
                        value={showDrawerCountryDropdown ? drawerCountrySearch : editCountry}
                        onChange={(e) => setDrawerCountrySearch(e.target.value)}
                        onFocus={() => setShowDrawerCountryDropdown(true)}
                        className="bg-transparent w-full text-slate-200 focus:outline-none placeholder-slate-600 text-sm font-medium"
                      />
                      <span className="text-slate-500 text-[10px]">▼</span>
                    </div>

                    {showDrawerCountryDropdown && (
                      <div className="absolute left-0 right-0 mt-1 bg-slate-950 border border-slate-800 rounded-lg max-h-48 overflow-y-auto z-50 shadow-2xl scrollbar-thin divide-y divide-slate-900/60 animate-fadeIn">
                        {(() => {
                          const matches = COUNTRIES.filter(c =>
                            c.toLowerCase().includes(drawerCountrySearch.toLowerCase())
                          );
                          if (matches.length === 0) {
                            return <div className="p-3 text-xs text-slate-600 font-medium bg-slate-950">No countries found</div>;
                          }
                          return matches.map(c => (
                            <div
                              key={c}
                              onClick={() => {
                                setEditCountry(c);
                                setDrawerCountrySearch('');
                                setShowDrawerCountryDropdown(false);
                              }}
                              className={`p-2.5 text-xs text-slate-355 hover:bg-purple-950/40 hover:text-purple-300 transition-colors cursor-pointer font-medium bg-slate-950 ${editCountry === c ? 'bg-purple-950/20 text-purple-300 font-semibold' : ''
                                }`}
                            >
                              {c}
                            </div>
                          ));
                        })()}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block mb-1.5">State / Region</label>
                    <input
                      type="text"
                      value={editState}
                      onChange={(e) => setEditState(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg py-2.5 px-4 text-slate-200 text-sm focus:outline-none normal-case font-medium"
                      placeholder="e.g. California, Delhi"
                    />
                  </div>
                </form>
              ) : (
                /* VIEW PARTNER DETAILS STATIC LIST */
                <div className="space-y-4 text-xs font-semibold text-slate-450 uppercase tracking-wider">
                  <div>
                    <label className="block text-slate-500 mb-1">Country</label>
                    <p className="text-sm font-medium text-slate-200 normal-case">{activeChatUser.country}</p>
                  </div>
                  {activeChatUser.state && (
                    <div>
                      <label className="block text-slate-500 mb-1">State / Region</label>
                      <p className="text-sm font-medium text-slate-200 normal-case">{activeChatUser.state}</p>
                    </div>
                  )}
                  <div>
                    <label className="block text-slate-500 mb-1">Gender</label>
                    <p className="text-sm font-medium text-slate-200 normal-case">{activeChatUser.gender}</p>
                  </div>
                  <div>
                    <label className="block text-slate-500 mb-1">Age</label>
                    <p className="text-sm font-medium text-slate-200 normal-case">{activeChatUser.age} Years Old</p>
                  </div>
                </div>
              )}
            </div>

            {profileType === 'self' && (
              <button
                onClick={saveProfile}
                className="w-full bg-purple-650 hover:bg-purple-550 text-white font-bold py-3 rounded-lg shadow-lg hover:shadow-purple-500/10 cursor-pointer"
              >
                Save Details
              </button>
            )}

          </div>
        </div>
      )}

      {/* INACTIVITY WARNING GLASSMORPHIC MODAL */}
      {showInactivityWarning && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm p-6 text-center shadow-2xl relative space-y-4">
            <div className="mx-auto w-12 h-12 bg-amber-500/10 border border-amber-500/35 rounded-full flex items-center justify-center text-amber-500 animate-pulse">
              <Clock className="w-6 h-6" />
            </div>
            
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-slate-100">Are you still there?</h3>
              <p className="text-xs text-slate-400 leading-normal">
                You've been inactive for 14.5 minutes. To protect your session, you will be automatically logged out in:
              </p>
            </div>
            
            <div className="py-1">
              <span className="text-4xl font-extrabold text-amber-550 tabular-nums">
                {inactivityWarningSeconds}
              </span>
              <span className="text-[10px] text-slate-500 font-bold block mt-1 uppercase tracking-wider">seconds remaining</span>
            </div>
            
            <div className="flex flex-col gap-2 pt-2">
              <button
                onClick={keepSessionActive}
                className="w-full bg-purple-600 hover:bg-purple-500 text-white font-bold py-2.5 rounded-xl transition-all shadow-md hover:shadow-purple-500/10 cursor-pointer text-xs"
              >
                Yes, Continue Chatting
              </button>
              <button
                onClick={() => logout(false)}
                className="w-full bg-slate-950/40 hover:bg-slate-850 hover:text-red-400 text-slate-400 border border-slate-850 py-2.5 rounded-xl transition-colors cursor-pointer text-xs font-semibold"
              >
                Logout Now
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

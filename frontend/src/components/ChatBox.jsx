'use client';

import { useEffect, useState } from 'react';
import { apiRequest } from '@/services/api';
import { getSocket, disconnectSocket } from '@/services/socket';

const MODES = [
  {
    id: 'coding',
    label: 'Coding',
    symbol: '</>',
    badge: 'Code, Debug & Architecture',
  },
  {
    id: 'study',
    label: 'Study',
    symbol: '📖',
    badge: 'Clear Notes & Exam Prep',
  },
  {
    id: 'financial',
    label: 'Financial Bot',
    symbol: '₹',
    badge: 'Budgets, Ledger & Strategy',
  },
  {
    id: 'professional',
    label: 'Professional Bot',
    symbol: '💼',
    badge: 'Sharp, Formal & Structured',
  },
  {
    id: 'bot',
    label: 'Astra Bot',
    symbol: '✦',
    badge: 'All-Round Smart Assistant',
  },
];

export default function ChatBox({ user, token, onUserUpdate, onLogout }) {
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [category, setCategory] = useState(user?.preferences?.defaultCategory || 'bot');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [ratingId, setRatingId] = useState(null);
  const [error, setError] = useState('');

  // Profile Modal State
  const [showProfile, setShowProfile] = useState(false);
  const [profileName, setProfileName] = useState(user?.name || '');
  const [botName, setBotName] = useState(user?.preferences?.botName || 'Gemini 6 Astra');
  const [defaultCategory, setDefaultCategory] = useState(
    user?.preferences?.defaultCategory || 'bot'
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState('');

  const loadSessions = async () => {
    try {
      const data = await apiRequest('/sessions', { token });
      setSessions(data.sessions || []);
    } catch (err) {
      setError(err.message);
    }
  };

  const loadProfile = async () => {
    try {
      const data = await apiRequest('/auth/profile', { token });
      if (data.user) {
        setProfileName(data.user.name || '');
        setBotName(data.user.preferences?.botName || 'Gemini 6 Astra');
        const prefCat = data.user.preferences?.defaultCategory || 'bot';
        setDefaultCategory(prefCat);
        if (!activeSessionId) setCategory(prefCat);
        if (onUserUpdate) onUserUpdate(data.user);
      }
    } catch {
      // Fallback to cached user if profile endpoint isn't active yet
    }
  };

  const loadMessages = async (sessionId) => {
    try {
      setError('');
      const data = await apiRequest(`/sessions/${sessionId}/messages`, { token });
      setActiveSessionId(sessionId);
      setMessages(data.messages || []);
      if (data.session?.category) {
        setCategory(data.session.category);
      }
      const sock = getSocket(token);
      sock?.emit('session:join', { sessionId });
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadSessions();
    loadProfile();

    const sock = getSocket(token);
    if (!sock) return undefined;

    const onConnect = () => setSocketConnected(true);
    const onDisconnect = () => setSocketConnected(false);

    const onThinking = ({ thinking }) => {
      setSending(Boolean(thinking));
    };

    const onReply = ({ session, userMessage, aiMessage, sessions: updatedSessions }) => {
      setActiveSessionId(session._id);
      setMessages((prev) => {
        const withoutTemp = prev.filter((m) => !String(m._id).startsWith('temp-'));
        const existsAi = withoutTemp.some((m) => m._id === aiMessage._id);
        if (existsAi) return withoutTemp;
        const existsUser = withoutTemp.some((m) => m._id === userMessage._id);
        return existsUser
          ? [...withoutTemp, aiMessage]
          : [...withoutTemp, userMessage, aiMessage];
      });
      if (Array.isArray(updatedSessions)) {
        setSessions(updatedSessions);
      } else {
        loadSessions();
      }
      setSending(false);
    };

    const onSocketError = ({ error: sockErr }) => {
      setError(sockErr || 'WebSocket error occurred.');
      setSending(false);
    };

    setSocketConnected(sock.connected);
    sock.on('connect', onConnect);
    sock.on('disconnect', onDisconnect);
    sock.on('chat:thinking', onThinking);
    sock.on('chat:reply', onReply);
    sock.on('chat:error', onSocketError);

    return () => {
      sock.off('connect', onConnect);
      sock.off('disconnect', onDisconnect);
      sock.off('chat:thinking', onThinking);
      sock.off('chat:reply', onReply);
      sock.off('chat:error', onSocketError);
    };
  }, [token]);

  const handleLogoutClick = () => {
    disconnectSocket();
    onLogout();
  };

  const handleNewChat = () => {
    setActiveSessionId(null);
    setMessages([]);
    setCategory(defaultCategory);
    setError('');
  };

  const handleOpenProfile = () => {
    setProfileName(user?.name || '');
    setBotName(user?.preferences?.botName || 'Gemini 6 Astra');
    setDefaultCategory(user?.preferences?.defaultCategory || category);
    setProfileSuccess('');
    setShowProfile(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileSuccess('');
    setError('');

    try {
      const data = await apiRequest('/auth/profile', {
        method: 'PUT',
        token,
        body: {
          name: profileName,
          botName,
          defaultCategory,
        },
      });

      if (data.user && onUserUpdate) {
        onUserUpdate(data.user);
      }
      setCategory(defaultCategory);
      setProfileSuccess('Profile updated successfully.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRateMessage = async (messageId, rating) => {
    if (!messageId || ratingId === messageId) return;
    setRatingId(messageId);
    setError('');

    try {
      const data = await apiRequest(`/messages/${messageId}/rate`, {
        method: 'PATCH',
        token,
        body: { rating },
      });

      if (data.message) {
        setMessages((prev) =>
          prev.map((m) => (m._id === messageId ? { ...m, rating: data.message.rating } : m))
        );
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setRatingId(null);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim() || sending) return;

    const promptText = input.trim();
    setInput('');
    setSending(true);
    setError('');

    const optimisticUserMsg = {
      _id: `temp-${Date.now()}`,
      sender: 'user',
      content: promptText,
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);

    const sock = getSocket(token);
    if (sock && sock.connected) {
      sock.emit('chat:send', {
        sessionId: activeSessionId,
        message: promptText,
        category,
      });
      return;
    }

    try {
      const data = await apiRequest('/chat', {
        method: 'POST',
        token,
        body: {
          sessionId: activeSessionId,
          message: promptText,
          category,
        },
      });

      setActiveSessionId(data.session._id);
      setMessages((prev) => [
        ...prev.filter((m) => m._id !== optimisticUserMsg._id),
        data.userMessage,
        data.aiMessage,
      ]);
      await loadSessions();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const activeMode = MODES.find((m) => m.id === category) || MODES[4];
  const displayBotName = user?.preferences?.botName || botName || 'Gemini 6 Astra';
  const userInitial = (user?.name || 'U').charAt(0).toUpperCase();

  return (
    <div className="fixed inset-0 flex h-screen w-screen max-w-none overflow-hidden bg-zinc-950 text-white">
      {/* Sidebar: Past Sessions & Profile Trigger */}
      <aside className="flex w-72 shrink-0 flex-col border-r border-amber-500/15 bg-zinc-950/95 p-4 backdrop-blur-xl">
        <div className="flex items-center justify-between gap-2 border-b border-zinc-800/80 pb-3.5">
          <button
            type="button"
            onClick={handleOpenProfile}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1.5 text-left transition hover:bg-zinc-900"
            title="Open Profile Settings"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-amber-400/50 bg-gradient-to-br from-amber-500/25 to-yellow-500/10 text-xs font-extrabold text-amber-300">
              {userInitial}
            </div>
            <div className="min-w-0">
              <span className="block truncate text-sm font-bold text-white">
                {user?.name}
              </span>
              <span className="block text-[11px] font-semibold text-amber-400/85">
                View Profile
              </span>
            </div>
          </button>

          <button
            onClick={handleLogoutClick}
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-semibold text-zinc-300 transition hover:border-amber-500/40 hover:text-amber-300"
          >
            Logout
          </button>
        </div>

        <button
          onClick={handleNewChat}
          className="mt-4 w-full rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 px-3 py-2.5 text-xs font-bold tracking-wide text-zinc-950 shadow-lg shadow-amber-500/15 transition hover:brightness-110"
        >
          + New Chat
        </button>

        <p className="mt-5 px-1 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
          Chat History
        </p>

        <div className="mt-2 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
          {sessions.map((s) => (
            <button
              key={s._id}
              onClick={() => loadMessages(s._id)}
              className={`w-full truncate rounded-xl border px-3 py-2.5 text-left text-xs transition ${
                activeSessionId === s._id
                  ? 'border-amber-500/50 bg-amber-500/10 font-bold text-amber-300'
                  : 'border-transparent font-semibold text-zinc-300 hover:border-zinc-800 hover:bg-zinc-900/90'
              }`}
            >
              {s.title || 'New Chat'}
            </button>
          ))}
        </div>

        {/* Bottom Profile Quick Bar */}
        <button
          type="button"
          onClick={handleOpenProfile}
          className="mt-3 flex items-center justify-between rounded-xl border border-amber-500/20 bg-zinc-900/80 px-3 py-2.5 text-left transition hover:border-amber-400/50 hover:bg-zinc-900"
        >
          <div>
            <p className="text-xs font-bold text-white">Profile & Preferences</p>
            <p className="text-[11px] font-medium text-zinc-400">
              {sessions.length} saved {sessions.length === 1 ? 'chat' : 'chats'}
            </p>
          </div>
          <span className="rounded-lg bg-amber-500/15 px-2 py-1 text-[11px] font-bold text-amber-300">
            Edit
          </span>
        </button>
      </aside>

      {/* Main Chat Area */}
      <section className="flex min-w-0 flex-1 flex-col bg-gradient-to-b from-zinc-900 via-zinc-950 to-black">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/15 bg-zinc-950/80 px-6 py-3.5 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-xs font-extrabold text-amber-300 shadow-inner">
              {activeMode.symbol}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-wide text-white">
                  {displayBotName}
                </h1>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    socketConnected
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-zinc-800 text-zinc-400'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      socketConnected ? 'bg-emerald-400' : 'bg-zinc-500'
                    }`}
                  />
                  {socketConnected ? 'Live Socket' : 'HTTP'}
                </span>
              </div>
              <p className="text-[11px] font-medium text-amber-400/85">
                {activeMode.symbol} {activeMode.label} • {activeMode.badge}
              </p>
            </div>
          </div>

          {/* Mode Selector Pill Bar */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-amber-500/25 bg-zinc-900/90 p-1.5 shadow-lg shadow-black/40 backdrop-blur-md">
            <span className="hidden pl-2 pr-1 text-[11px] font-bold uppercase tracking-wider text-amber-400 xl:inline">
              Select a Mode
            </span>
            {MODES.map((mode) => {
              const isSelected = category === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setCategory(mode.id)}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    isSelected
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 shadow-md shadow-amber-500/25'
                      : 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
                  }`}
                >
                  <span className="font-extrabold">{mode.symbol}</span>
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>
        </header>

        {error && (
          <div className="mx-6 mt-3 rounded-xl border border-red-800/80 bg-red-950/70 px-4 py-2.5 text-xs font-semibold text-red-200 backdrop-blur-md">
            {error}
          </div>
        )}

        <div className="flex-1 space-y-3.5 overflow-y-auto p-6">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="rounded-2xl border border-amber-500/20 bg-zinc-900/70 px-6 py-5 backdrop-blur-md">
                <p className="text-sm font-bold text-amber-300">
                  {displayBotName} — {activeMode.symbol} {activeMode.label}
                </p>
                <p className="mt-1 text-xs font-medium text-zinc-400">
                  {activeMode.badge}. Type a prompt below to begin.
                </p>
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.sender === 'user';
              return (
                <div
                  key={msg._id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      isUser
                        ? 'bg-gradient-to-r from-amber-500 to-yellow-400 font-bold text-zinc-950 shadow-md shadow-amber-500/15'
                        : 'border border-amber-500/20 bg-zinc-900/85 font-semibold text-zinc-100 shadow-lg shadow-black/30 backdrop-blur-md'
                    }`}
                  >
                    {msg.content}
                  </div>

                  {!isUser && (
                    <div className="mt-1.5 flex items-center gap-1.5 pl-1">
                      <button
                        type="button"
                        disabled={ratingId === msg._id}
                        onClick={() => handleRateMessage(msg._id, 'up')}
                        title="Helpful response"
                        className={`rounded-lg border px-2 py-0.5 text-xs font-bold transition ${
                          msg.rating === 'up'
                            ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                            : 'border-zinc-800 bg-zinc-900/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                        }`}
                      >
                        👍
                      </button>
                      <button
                        type="button"
                        disabled={ratingId === msg._id}
                        onClick={() => handleRateMessage(msg._id, 'down')}
                        title="Needs improvement"
                        className={`rounded-lg border px-2 py-0.5 text-xs font-bold transition ${
                          msg.rating === 'down'
                            ? 'border-red-500/70 bg-red-500/20 text-red-300'
                            : 'border-zinc-800 bg-zinc-900/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                        }`}
                      >
                        👎
                      </button>
                      {msg.rating && (
                        <span className="text-[11px] font-medium text-zinc-500">
                          {msg.rating === 'up' ? 'Liked' : 'Feedback saved'}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex justify-start">
              <div className="rounded-2xl border border-amber-500/20 bg-zinc-900/85 px-4 py-2.5 text-xs font-semibold text-amber-300/90 backdrop-blur-md">
                {displayBotName} ({activeMode.symbol} {activeMode.label}) is thinking...
              </div>
            </div>
          )}
        </div>

        <form
          onSubmit={handleSend}
          className="flex gap-2.5 border-t border-amber-500/15 bg-zinc-950/85 p-4 backdrop-blur-xl"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Message ${displayBotName} in ${activeMode.label} mode...`}
            className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900/90 px-4 py-3 text-sm font-semibold text-white placeholder-zinc-500 outline-none transition focus:border-amber-400"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 px-6 py-3 text-sm font-bold text-zinc-950 shadow-lg shadow-amber-500/20 transition hover:brightness-110 disabled:opacity-50"
          >
            Send
          </button>
        </form>
      </section>

      {/* Profile Modal */}
      {showProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl border border-amber-500/30 bg-zinc-950 p-6 shadow-2xl shadow-black">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full border border-amber-400/50 bg-amber-500/15 text-base font-extrabold text-amber-300">
                  {userInitial}
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">User Profile</h2>
                  <p className="text-xs font-medium text-zinc-400">{user?.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowProfile(false)}
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-bold text-zinc-300 hover:border-amber-500/40 hover:text-white"
              >
                Close
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Total Sessions
                </p>
                <p className="mt-1 text-lg font-extrabold text-amber-400">
                  {sessions.length}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Active Mode
                </p>
                <p className="mt-1 text-sm font-extrabold text-white">
                  {activeMode.symbol} {activeMode.label}
                </p>
              </div>
            </div>

            {profileSuccess && (
              <div className="mt-4 rounded-xl border border-emerald-700/70 bg-emerald-950/60 px-3.5 py-2 text-xs font-semibold text-emerald-300">
                {profileSuccess}
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-zinc-300">
                  Display Name
                </label>
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  required
                  className="mt-1.5 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm font-semibold text-white outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300">
                  Assistant Name
                </label>
                <input
                  type="text"
                  value={botName}
                  onChange={(e) => setBotName(e.target.value)}
                  placeholder="Gemini 6 Astra"
                  className="mt-1.5 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm font-semibold text-white outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300">
                  Default Chat Mode
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {MODES.map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setDefaultCategory(mode.id)}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
                        defaultCategory === mode.id
                          ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
                      }`}
                    >
                      <span>{mode.symbol}</span>
                      <span className="truncate">{mode.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProfile(false)}
                  className="rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2.5 text-xs font-bold text-zinc-300 hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 px-5 py-2.5 text-xs font-bold text-zinc-950 shadow-lg shadow-amber-500/20 transition hover:brightness-110 disabled:opacity-50"
                >
                  {savingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
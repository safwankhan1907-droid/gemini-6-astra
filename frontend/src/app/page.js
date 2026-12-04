'use client';

import { useEffect, useState } from 'react';
import AuthForm from '@/components/AuthForm';
import ChatBox from '@/components/ChatBox';

export default function HomePage() {
  const [auth, setAuth] = useState({ token: null, user: null });
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const savedToken = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (savedToken && savedUser) {
      try {
        setAuth({ token: savedToken, user: JSON.parse(savedUser) });
      } catch {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      }
    }
    setHydrated(true);
  }, []);

  const handleAuthSuccess = ({ token, user }) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    setAuth({ token, user });
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setAuth({ token: null, user: null });
  };

  if (!hydrated) {
    return (
      <main className="flex min-h-screen w-full items-center justify-center bg-zinc-950 p-0 text-sm text-zinc-400">
        Loading...
      </main>
    );
  }

  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-zinc-950 p-0 text-white">
      {auth.token ? (
        <ChatBox user={auth.user} token={auth.token} onLogout={handleLogout} />
      ) : (
        <AuthForm onAuthSuccess={handleAuthSuccess} />
      )}
    </main>
  );
}
'use client';

import { useState } from 'react';
import { apiRequest } from '@/services/api';

export default function AuthForm({ onAuthSuccess }) {
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    setLoading(true);
    setError('');
    setSuccessMsg('');

    try {
      const normalizedEmail = email.trim().toLowerCase();

      if (isRegister) {
        await apiRequest('/auth/register', {
          method: 'POST',
          body: {
            name: name.trim(),
            email: normalizedEmail,
            password,
          },
        });

        setIsRegister(false);
        setName('');
        setPassword('');
        setSuccessMsg('Account created! Please sign in with your email and password.');
        return;
      }

      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: {
          email: normalizedEmail,
          password,
        },
      });

      onAuthSuccess({ token: data.token, user: data.user });
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-amber-500/25 bg-zinc-950 p-7 shadow-2xl shadow-black">
      <h1 className="text-2xl font-bold text-white">
        {isRegister ? 'Create Account' : 'Welcome Back'}
      </h1>
      <p className="mt-1 text-xs font-medium text-zinc-400">
        {isRegister
          ? 'Register to save your chat sessions and history.'
          : 'Sign in to continue to Gemini 6 Astra.'}
      </p>

      {successMsg && (
        <div className="mt-4 rounded-xl border border-emerald-700/80 bg-emerald-950/75 px-4 py-2.5 text-xs font-semibold text-emerald-200">
          {successMsg}
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-xl border border-red-800/80 bg-red-950/75 px-4 py-2.5 text-xs font-semibold text-red-200">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        {isRegister && (
          <div>
            <label className="block text-xs font-bold text-zinc-300">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="farooque"
              required={isRegister}
              className="mt-1.5 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm font-semibold text-white placeholder-zinc-500 outline-none focus:border-amber-400"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-zinc-300">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="farooque.astra2026@gmail.com"
            required
            className="mt-1.5 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm font-semibold text-white placeholder-zinc-500 outline-none focus:border-amber-400"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-zinc-300">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
            className="mt-1.5 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm font-semibold text-white placeholder-zinc-500 outline-none focus:border-amber-400"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 px-4 py-3 text-sm font-bold text-zinc-950 shadow-lg shadow-amber-500/20 transition hover:brightness-110 disabled:opacity-50"
        >
          {loading
            ? isRegister
              ? 'Creating Account...'
              : 'Signing In...'
            : isRegister
            ? 'Sign Up'
            : 'Sign In'}
        </button>
      </form>

      <div className="mt-5 text-center">
        <button
          type="button"
          onClick={() => {
            setIsRegister((prev) => !prev);
            setError('');
            setSuccessMsg('');
          }}
          className="text-xs font-medium text-zinc-400 transition hover:text-amber-300"
        >
          {isRegister
            ? 'Already have an account? Sign in'
            : "Don't have an account? Sign up"}
        </button>
      </div>
    </div>
  );
}
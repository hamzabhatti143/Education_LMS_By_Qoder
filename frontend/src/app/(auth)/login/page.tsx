'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { auth } from '@/lib/api';

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-gray-50"><div className="w-10 h-10 border-3 border-blue-200 border-t-blue-600 rounded-full animate-spin" /></div>}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const searchParams = useSearchParams();
  const from = searchParams.get('from') || '/teacher/dashboard';
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!mounted) return;

    if (!email || !password) {
      setError('Please enter both email and password');
      return;
    }

    setError('');
    setLoading(true);

    try {
      // OAuth2 form login → { access_token, token_type, role }
      const data = await auth.login(email, password);
      const token = data.access_token;
      document.cookie = `access_token=${token}; path=/; max-age=86400; SameSite=Lax`;

      // Load the full profile to cache school_id for downstream requests.
      let role = data.role;
      try {
        const me = await auth.me();
        role = me.data?.role || role;
        if (me.data?.school_id) localStorage.setItem('school_id', String(me.data.school_id));
      } catch {
        /* non-fatal — role from login response is sufficient to route */
      }

      let redirectPath = from;
      if (role === 'student') {
        redirectPath = '/students/dashboard';
      } else if (role === 'super_admin') {
        redirectPath = from.startsWith('/admin') ? from : '/admin/dashboard';
      } else if (role === 'teacher') {
        redirectPath = from.startsWith('/teacher') ? from : '/teacher/dashboard';
      }

      window.location.href = redirectPath;
    } catch (err: any) {
      const detail = err.response?.data?.message || err.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : 'Login failed. Please check your credentials.');
      setLoading(false);
    }
  };

  if (!mounted) return null;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8">
        <h2 className="text-3xl font-bold text-center mb-6">Login to EduPlatform</h2>

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              placeholder="Enter your email"
              autoComplete="email"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              placeholder="Enter your password"
              autoComplete="current-password"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>

        <div className="mt-6 pt-6 border-t border-gray-200 text-center">
          <p className="text-sm text-gray-600 mb-2">Don&apos;t have an account?</p>
          <a href="/register" className="text-blue-600 hover:text-blue-700 font-medium text-sm">
            Register your school →
          </a>
          <p className="text-xs text-gray-400 mt-3">
            Student?{' '}
            <a href="/students/login" className="text-purple-600 hover:text-purple-700 font-medium">
              Login here
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}

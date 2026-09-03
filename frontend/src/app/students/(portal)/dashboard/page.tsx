'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { chatApi } from '@/lib/api';
import { resolveCurrentUser } from '@/lib/auth';

interface SubjectItem { id: string; name: string }

export default function StudentDashboard() {
  const [name, setName] = useState('Student');
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [streak, setStreak] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const me = await resolveCurrentUser();
        if (me) setName(me.full_name || me.email?.split('@')[0] || 'Student');
        const [subjRes, streakRes] = await Promise.all([
          chatApi.subjects().catch(() => ({ data: [] })),
          chatApi.streak().catch(() => ({ data: { streak_count: 0 } })),
        ]);
        setSubjects(subjRes.data || []);
        setStreak(streakRes.data?.streak_count ?? 0);
      } catch {
        setError('Failed to load dashboard');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return <div className="flex justify-center py-24"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600" /></div>;
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-800 mb-1">Welcome back, {name} 👋</h1>
      <p className="text-gray-500 mb-6">Study smarter with your AI tutor.</p>

      {error && <div className="bg-red-100 text-red-700 p-3 rounded-lg mb-4">{error}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div className="bg-white rounded-xl shadow-sm p-5 border border-gray-100">
          <p className="text-sm text-gray-500">Study Streak</p>
          <p className="text-3xl font-bold text-purple-600">{streak} day{streak === 1 ? '' : 's'}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm p-5 border border-gray-100">
          <p className="text-sm text-gray-500">Subjects</p>
          <p className="text-3xl font-bold text-blue-600">{subjects.length}</p>
        </div>
        <Link href="/students/ai-tutor" className="bg-purple-600 rounded-xl shadow-sm p-5 text-white flex flex-col justify-center hover:bg-purple-700">
          <p className="text-sm opacity-90">Need help?</p>
          <p className="text-lg font-bold">Ask the AI Tutor →</p>
        </Link>
      </div>

      <h2 className="text-lg font-bold text-gray-800 mb-3">Your Subjects</h2>
      {subjects.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-gray-500">
          No subjects assigned yet. Your teacher will assign subjects to you.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {subjects.map((s) => (
            <Link key={s.id} href="/students/ai-tutor" className="bg-white rounded-xl shadow-sm p-5 border border-gray-100 hover:shadow-md transition-shadow">
              <div className="w-10 h-10 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center font-bold mb-3">
                {s.name?.[0]?.toUpperCase() || 'S'}
              </div>
              <h3 className="font-semibold text-gray-800">{s.name}</h3>
              <p className="text-sm text-purple-600 mt-2">Study with AI Tutor →</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

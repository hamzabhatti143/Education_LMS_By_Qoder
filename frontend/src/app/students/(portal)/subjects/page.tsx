'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { chatApi } from '@/lib/api';

interface SubjectItem { id: string; name: string }

const SUBJECT_COLORS = [
  'bg-indigo-100 text-indigo-600',
  'bg-purple-100 text-purple-600',
  'bg-blue-100 text-blue-600',
  'bg-green-100 text-green-600',
  'bg-pink-100 text-pink-600',
  'bg-orange-100 text-orange-600',
];

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    chatApi.subjects()
      .then((r) => setSubjects(r.data || []))
      .catch(() => setSubjects([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="flex justify-center py-24"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600" /></div>;
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-800 mb-1">My Subjects</h1>
      <p className="text-gray-500 mb-6">Study any subject with your AI tutor.</p>

      {subjects.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-gray-500">
          No subjects assigned yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {subjects.map((s, i) => (
            <Link key={s.id} href="/students/ai-tutor" className="bg-white rounded-xl shadow-sm p-5 border border-gray-100 hover:shadow-md transition-shadow">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold mb-3 ${SUBJECT_COLORS[i % SUBJECT_COLORS.length]}`}>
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

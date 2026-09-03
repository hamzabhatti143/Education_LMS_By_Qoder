'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { adminApi } from '@/lib/api';
import { AdminClassListItem } from '@/lib/types';

// The deployed backend lists students per class (no school-wide student list),
// so this page routes the admin to a class to manage its students.
export default function StudentsPage() {
  const [classes, setClasses] = useState<AdminClassListItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi.listClasses()
      .then((r) => setClasses(r.data))
      .catch(() => setClasses([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="flex justify-center py-24"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600" /></div>;
  }

  return (
    <div>
      <h1 className="text-3xl font-bold text-gray-800 mb-2">Students</h1>
      <p className="text-gray-500 mb-8">Students are managed within each class. Choose a class to view or add students.</p>

      {classes.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 p-12 text-center text-gray-500">
          No classes yet. <Link href="/admin/classes" className="text-purple-600 font-medium">Create a class →</Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {classes.map((cls) => (
            <Link key={cls.id} href={`/admin/classes/${cls.id}/students`} className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow">
              <h3 className="text-lg font-bold text-gray-800 mb-1">{cls.name}</h3>
              <p className="text-sm text-gray-600">{cls.student_count} student{cls.student_count !== 1 ? 's' : ''}</p>
              <p className="text-sm text-purple-600 mt-3 font-medium">Manage students →</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

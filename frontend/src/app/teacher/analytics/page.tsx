'use client';

import { useEffect, useState } from 'react';
import { analytics } from '@/lib/api';

interface DashboardData {
  total_classes: number;
  total_students: number;
  total_content_uploaded: number;
  classes: { id: string; name: string; student_count?: number }[];
  recent_activity: any[];
}

export default function TeacherAnalyticsPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    analytics.getTeacherDashboard()
      .then((r) => setData(r.data))
      .catch((err: any) => setError(err.response?.data?.message || err.response?.data?.detail || 'Failed to load analytics'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center py-24"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600" /></div>;
  }

  if (error) {
    return <div className="text-center py-24"><h2 className="text-2xl font-bold text-red-600 mb-4">Error</h2><p className="text-gray-700">{error}</p></div>;
  }

  const stats = [
    { label: 'Total Classes', value: data?.total_classes ?? 0, color: 'text-purple-600' },
    { label: 'Total Students', value: data?.total_students ?? 0, color: 'text-blue-600' },
    { label: 'Content Uploaded', value: data?.total_content_uploaded ?? 0, color: 'text-orange-600' },
  ];

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Analytics</h1>
        <p className="text-sm text-gray-500 mt-1">Overview of your classes</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {stats.map((s) => (
          <div key={s.label} className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <p className="text-sm text-gray-600 mb-1">{s.label}</p>
            <p className={`text-3xl font-bold ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-800">Your Classes</h2>
        </div>
        {data?.classes && data.classes.length > 0 ? (
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Class</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Students</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.classes.map((c) => (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 text-sm font-medium text-gray-800">{c.name}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{c.student_count ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="text-center py-16 text-gray-500">No classes assigned yet.</div>
        )}
      </div>
    </div>
  );
}

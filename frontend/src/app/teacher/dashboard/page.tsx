'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuthStore, resolveCurrentUser } from '@/lib/auth';
import { teachers } from '@/lib/api';

export default function TeacherDashboard() {
  const user = useAuthStore((state) => state.user);
  const login = useAuthStore((state) => state.login);
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [classesList, setClassesList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      let currentUser = user;
      if (!currentUser || !currentUser.school_id) {
        currentUser = await resolveCurrentUser();
        if (currentUser) {
          login(currentUser, localStorage.getItem('access_token') || '');
        }
      }
      if (!currentUser) {
        window.location.href = '/login';
        return;
      }

      loadDashboard();
    })();
  }, []);

  const loadDashboard = async () => {
    try {
      // Single self-scoped call — backend derives the teacher from the JWT and
      // returns only this teacher's own stats and classes.
      const { data } = await teachers.getMyDashboard();
      setDashboardData(data.stats);
      setClassesList(data.classes || []);
    } catch (error: any) {
      console.error('Failed to load dashboard:', error);
      setError(error.response?.data?.detail || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-red-600 mb-4">Error</h2>
          <p className="text-gray-700 mb-4">{error}</p>
          <Link href="/login" className="bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700">
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Total Classes</p>
              <p className="text-3xl font-bold text-purple-600">{dashboardData?.total_classes || classesList.length}</p>
            </div>
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Total Students</p>
              <p className="text-3xl font-bold text-blue-600">{dashboardData?.total_students || 0}</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Total Content</p>
              <p className="text-3xl font-bold text-green-600">{dashboardData?.total_content || 0}</p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
            </div>
          </div>
        </div>
      </div>

      {/* Your Classes Section */}
      <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100 mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-gray-800">Your Classes</h2>
          <Link href="/teacher/classes" className="text-purple-600 hover:text-purple-700 font-medium text-sm">+ Add Class</Link>
        </div>

        {classesList.length === 0 ? (
          <div className="text-center py-12">
            <svg className="w-16 h-16 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
            <p className="text-gray-500 mb-4">No classes created yet.</p>
            <Link href="/teacher/classes" className="inline-block bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700">Create Your First Class</Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {classesList.map((cls) => (
              <div key={cls.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                <h3 className="font-semibold text-gray-800 mb-2">{cls.name}</h3>
                <p className="text-sm text-gray-600 mb-3">Class ID: {cls.id}</p>
                <div className="flex space-x-2">
                  <Link href={`/teacher/classes/${cls.id}/students`} className="text-purple-600 hover:text-purple-700 text-sm font-medium">Students</Link>
                  <span className="text-gray-300">|</span>
                  <Link href={`/teacher/classes/${cls.id}/subjects`} className="text-blue-600 hover:text-blue-700 text-sm font-medium">Subjects</Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Activity */}
      <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
        <h2 className="text-xl font-bold text-gray-800 mb-4">Recent Activity</h2>
        <div className="space-y-3">
          <div className="flex items-center py-3 border-b border-gray-100">
            <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center mr-4">
              <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
            </div>
            <div className="flex-1">
              <p className="text-gray-800 font-medium">System Ready</p>
              <p className="text-sm text-gray-500">Teacher portal is now active</p>
            </div>
            <span className="text-xs text-gray-400">Just now</span>
          </div>
        </div>
      </div>
    </div>
  );
}

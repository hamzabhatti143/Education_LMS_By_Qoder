'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore, getCurrentUser } from '@/lib/auth';
import Sidebar from '@/components/layout/Sidebar';

export default function StudentPortalLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout } = useAuthStore();
  const [studentName, setStudentName] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (!token) {
      router.replace('/students/login');
      return;
    }

    const currentUser = getCurrentUser();
    if (!currentUser) {
      router.replace('/students/login');
      return;
    }

    if (currentUser.role !== 'student') {
      router.replace('/login');
      return;
    }

    setStudentName(currentUser.full_name || (currentUser.email ? currentUser.email.split('@')[0] : 'Student'));
    setLoading(false);
  }, [router, pathname]);

  const handleLogout = async () => {
    await logout();
    router.replace('/students/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="w-10 h-10 border-3 border-primary-200 border-t-primary-600 rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-gray-500">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar studentName={studentName} onLogout={handleLogout} />
      <main className="lg:ml-64 pt-14 lg:pt-0">
        <div className="p-4 lg:p-8 max-w-7xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}

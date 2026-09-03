'use client';

import { useEffect, useState } from 'react';
import { useAuthStore, resolveCurrentUser } from '@/lib/auth';
import { classes as classesApi } from '@/lib/api';

interface ClassInfo {
  id: string;
  name: string;
}

export default function ClassesPage() {
  const user = useAuthStore((state) => state.user);
  const login = useAuthStore((state) => state.login);
  const [classesList, setClassesList] = useState<ClassInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create modal
  const [showModal, setShowModal] = useState(false);
  const [className, setClassName] = useState('');
  const [creating, setCreating] = useState(false);

  // Edit modal
  const [editingClass, setEditingClass] = useState<ClassInfo | null>(null);
  const [editName, setEditName] = useState('');
  const [saving, setSaving] = useState(false);

  // Delete confirmation
  const [deletingClass, setDeletingClass] = useState<ClassInfo | null>(null);
  const [deleting, setDeleting] = useState(false);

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
      loadClasses(currentUser.school_id);
    })();
  }, []);

  const loadClasses = async (schoolId?: string) => {
    if (!schoolId) {
      setError('Could not determine your school. Please log out and log in again.');
      setLoading(false);
      return;
    }
    try {
      const response = await classesApi.getAll();
      setClassesList(response.data || []);
    } catch (err) {
      console.error('Failed to load classes:', err);
      setError('Failed to load classes');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!className.trim()) {
      setError('Please enter a class name');
      return;
    }

    setCreating(true);
    try {
      await classesApi.create({ name: className });
      setShowModal(false);
      setClassName('');
      const currentUser = useAuthStore.getState().user;
      await loadClasses(currentUser?.school_id);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to create class');
    } finally {
      setCreating(false);
    }
  };

  const handleEditClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClass) return;
    if (!editName.trim()) {
      setError('Please enter a class name');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await classesApi.update(editingClass.id, editName.trim());
      setClassesList(prev => prev.map(c => c.id === editingClass.id ? { ...c, name: editName.trim() } : c));
      setEditingClass(null);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to update class');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClass = async () => {
    if (!deletingClass) return;
    setDeleting(true);
    setError('');
    try {
      await classesApi.remove(deletingClass.id);
      setClassesList(prev => prev.filter(c => c.id !== deletingClass.id));
      setDeletingClass(null);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to delete class');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center py-24"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div></div>;
  }

  return (
    <div>
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-800">Classes</h1>
          <button
            onClick={() => { setShowModal(true); setError(''); }}
            className="bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700 flex items-center"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
            Add Class
          </button>
        </div>

        {error && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">{error}<button onClick={() => setError('')} className="float-right font-bold">×</button></div>}

        {classesList.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center border border-gray-100">
            <svg className="w-20 h-20 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
            <h2 className="text-xl font-semibold text-gray-700 mb-2">No classes yet</h2>
            <p className="text-gray-500 mb-6">Create your first class to get started</p>
            <button onClick={() => setShowModal(true)} className="bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700">Create Class</button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {classesList.map((cls) => (
              <div key={cls.id} className="bg-white rounded-xl shadow-sm p-6 border border-gray-100 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-4">
                  <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                    <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
                  </div>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => { setEditingClass(cls); setEditName(cls.name); setError(''); }}
                      className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 p-2 rounded-lg"
                      title="Rename class"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                    </button>
                    <button
                      onClick={() => setDeletingClass(cls)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50 p-2 rounded-lg"
                      title="Delete class"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                    </button>
                  </div>
                </div>
                <h3 className="text-lg font-semibold text-gray-800 mb-2">{cls.name}</h3>
                <p className="text-sm text-gray-500 mb-4">Class ID: {cls.id}</p>
                <div className="flex space-x-3">
                  <a href={`/teacher/classes/${cls.id}/students`} className="flex-1 text-center bg-gray-100 text-gray-700 py-2 rounded-lg hover:bg-gray-200 text-sm font-medium">Students</a>
                  <a href={`/teacher/classes/${cls.id}/subjects`} className="flex-1 text-center bg-purple-100 text-purple-700 py-2 rounded-lg hover:bg-purple-200 text-sm font-medium">Subjects</a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Class Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-gray-800">Create New Class</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            {error && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">{error}</div>}

            <form onSubmit={handleCreateClass}>
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">Class Name</label>
                <input
                  type="text"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="e.g., Class 10-A"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  required
                  autoFocus
                />
              </div>

              <div className="flex space-x-3">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">Cancel</button>
                <button type="submit" disabled={creating} className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50">{creating ? 'Creating...' : 'Create Class'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Class Modal */}
      {editingClass && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-gray-800">Rename Class</h2>
              <button onClick={() => setEditingClass(null)} className="text-gray-400 hover:text-gray-600">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <form onSubmit={handleEditClass}>
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">Class Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="e.g., Class 10-A"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  required
                  autoFocus
                />
              </div>

              <div className="flex space-x-3">
                <button type="button" onClick={() => setEditingClass(null)} className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">Cancel</button>
                <button type="submit" disabled={saving} className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50">{saving ? 'Saving...' : 'Save Changes'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deletingClass && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-center w-12 h-12 rounded-full bg-red-100 mx-auto mb-4">
              <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
            </div>
            <h2 className="text-xl font-bold text-center mb-2">Delete Class</h2>
            <p className="text-gray-600 text-center mb-2">Delete <span className="font-semibold">{deletingClass.name}</span>?</p>
            <p className="text-sm text-gray-500 text-center mb-6">Students, subjects, and uploaded content in this class will no longer be accessible. This cannot be undone.</p>
            <div className="flex space-x-3">
              <button onClick={() => setDeletingClass(null)} className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">Cancel</button>
              <button onClick={handleDeleteClass} disabled={deleting} className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50">{deleting ? 'Deleting...' : 'Delete'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

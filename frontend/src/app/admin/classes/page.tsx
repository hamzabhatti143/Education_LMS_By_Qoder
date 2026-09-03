'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { adminApi } from '@/lib/api';
import { AdminClassListItem, TeacherListItem } from '@/lib/types';

export default function ClassesPage() {
  const [classes, setClasses] = useState<AdminClassListItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editClass, setEditClass] = useState<AdminClassListItem | null>(null);
  const [formName, setFormName] = useState('');
  const [formTeacherId, setFormTeacherId] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadClasses();
    loadTeachers();
  }, []);

  const loadClasses = async () => {
    try {
      const res = await adminApi.listClasses();
      setClasses(res.data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const loadTeachers = async () => {
    try {
      const res = await adminApi.listTeachers();
      setTeachers(res.data.filter((t: TeacherListItem) => t.is_active));
    } catch (err) { console.error(err); }
  };

  const resetForm = () => {
    setFormName(''); setFormTeacherId(undefined);
    setShowAdd(false); setEditClass(null);
  };

  const handleAdd = async () => {
    if (!formName) return;
    setSubmitting(true);
    try {
      await adminApi.createClass({ name: formName, teacher_id: formTeacherId });
      resetForm();
      await loadClasses();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to create class');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = async () => {
    if (!editClass || !formName) return;
    setSubmitting(true);
    try {
      await adminApi.updateClass(editClass.id, { name: formName, teacher_id: formTeacherId });
      resetForm();
      await loadClasses();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to update class');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (cls: AdminClassListItem) => {
    if (!confirm(`Delete class "${cls.name}"? This will soft-delete the class.`)) return;
    try {
      await adminApi.deleteClass(cls.id);
      await loadClasses();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to delete class');
    }
  };

  const openEdit = (c: AdminClassListItem) => {
    setFormName(c.name);
    setFormTeacherId(c.teacher_id);
    setEditClass(c);
  };

  if (loading) {
    return <div className="flex justify-center py-24"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600" /></div>;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold text-gray-800">Classes</h1>
        <button
          onClick={() => { resetForm(); setShowAdd(true); }}
          className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 transition-colors"
        >
          + Create Class
        </button>
      </div>

      {/* Add/Edit Modal */}
      {(showAdd || editClass) && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-8 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold text-gray-800 mb-6">
              {editClass ? 'Edit Class' : 'Create Class'}
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Class Name</label>
                <input
                  type="text" value={formName} onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500"
                  placeholder="e.g. Class 10-A"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Assign Teacher <span className="text-gray-400">(optional)</span>
                </label>
                <select
                  value={formTeacherId || ''}
                  onChange={(e) => setFormTeacherId(e.target.value || undefined)}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500"
                >
                  <option value="">No teacher assigned</option>
                  {teachers.map(t => (
                    <option key={t.id} value={t.id}>{t.full_name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex space-x-3 mt-6">
              <button onClick={resetForm} className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300">
                Cancel
              </button>
              <button
                onClick={editClass ? handleEdit : handleAdd}
                disabled={submitting || !formName}
                className="flex-1 bg-purple-600 text-white py-2 rounded-lg hover:bg-purple-700 disabled:opacity-50"
              >
                {submitting ? 'Saving...' : editClass ? 'Update' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Classes Grid */}
      {classes.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12 text-center">
          <p className="text-gray-500 mb-4">No classes created yet</p>
          <button onClick={() => { resetForm(); setShowAdd(true); }} className="text-purple-600 font-medium hover:text-purple-700">
            Create your first class
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {classes.map((cls) => (
            <div key={cls.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <h3 className="text-lg font-bold text-gray-800">{cls.name}</h3>
                <div className="flex space-x-2">
                  <button onClick={() => openEdit(cls)} className="text-purple-600 hover:text-purple-700 text-sm">Edit</button>
                  <button onClick={() => handleDelete(cls)} className="text-red-600 hover:text-red-700 text-sm">Delete</button>
                </div>
              </div>
              <div className="space-y-2 text-sm text-gray-600 mb-4">
                <p>Teacher: <span className="font-medium">{cls.teacher_name}</span></p>
                <div className="flex space-x-4">
                  <span>{cls.student_count} students</span>
                  <span>{cls.subject_count} subjects</span>
                  <span>{cls.content_count} content</span>
                </div>
              </div>
              <Link
                href={`/admin/classes/${cls.id}/students`}
                className="inline-block text-purple-600 hover:text-purple-700 font-medium text-sm"
              >
                View Students →
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

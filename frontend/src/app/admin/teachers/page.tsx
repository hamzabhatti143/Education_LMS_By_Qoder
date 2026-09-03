'use client';

import { useEffect, useState } from 'react';
import { adminApi } from '@/lib/api';
import { TeacherListItem } from '@/lib/types';

interface AssignClassItem {
  id: string;
  name: string;
  student_count: number;
  current_teacher_id: string;
  current_teacher_name: string | null;
}

export default function TeachersPage() {
  const [teachers, setTeachers] = useState<TeacherListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editTeacher, setEditTeacher] = useState<TeacherListItem | null>(null);
  const [createdCreds, setCreatedCreds] = useState<{ email: string; password: string } | null>(null);

  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Class assignment modal
  const [assignTeacher, setAssignTeacher] = useState<TeacherListItem | null>(null);
  const [assignLoading, setAssignLoading] = useState(false);
  const [assignSaving, setAssignSaving] = useState(false);
  const [assignError, setAssignError] = useState('');
  const [assignClasses, setAssignClasses] = useState<AssignClassItem[]>([]);
  const [selectedClassIds, setSelectedClassIds] = useState<Set<string>>(new Set());

  useEffect(() => { loadTeachers(); }, []);

  const openAssign = async (teacher: TeacherListItem) => {
    setAssignTeacher(teacher);
    setAssignError('');
    setAssignLoading(true);
    setAssignClasses([]);
    setSelectedClassIds(new Set());
    try {
      const res = await adminApi.getTeacherClasses(teacher.id);
      const assigned: AssignClassItem[] = res.data.assigned || [];
      const available: AssignClassItem[] = res.data.available || [];
      setAssignClasses([...assigned, ...available].sort((a, b) => a.name.localeCompare(b.name)));
      setSelectedClassIds(new Set(assigned.map((c) => c.id)));
    } catch (err: any) {
      setAssignError(err.response?.data?.detail || 'Failed to load class assignments');
    } finally {
      setAssignLoading(false);
    }
  };

  const toggleClass = (classId: string) => {
    setSelectedClassIds((prev) => {
      const next = new Set(prev);
      if (next.has(classId)) next.delete(classId); else next.add(classId);
      return next;
    });
  };

  const saveAssignments = async () => {
    if (!assignTeacher) return;
    setAssignSaving(true);
    setAssignError('');
    try {
      await adminApi.setTeacherClasses(assignTeacher.id, Array.from(selectedClassIds));
      setAssignTeacher(null);
      await loadTeachers();
    } catch (err: any) {
      setAssignError(err.response?.data?.detail || 'Failed to save assignments');
    } finally {
      setAssignSaving(false);
    }
  };

  const loadTeachers = async () => {
    try {
      const response = await adminApi.listTeachers();
      setTeachers(response.data);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load teachers');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormName(''); setFormEmail(''); setFormPassword('');
    setShowAdd(false); setEditTeacher(null); setCreatedCreds(null);
  };

  const handleAdd = async () => {
    if (!formName || !formEmail) return;
    setSubmitting(true);
    try {
      const res = await adminApi.createTeacher({
        full_name: formName, email: formEmail,
        password: formPassword || undefined,
      });
      setCreatedCreds({ email: res.data.email, password: res.data.initial_password });
      await loadTeachers();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to create teacher');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = async () => {
    // The connected backend does not expose a teacher-update endpoint.
    alert('Editing teacher details is not supported by the connected backend.');
    resetForm();
  };

  // Pending teachers (self-registered) can be approved; admin-created teachers
  // are already verified. There is no activate/deactivate on this backend.
  const toggleStatus = async (teacher: TeacherListItem) => {
    if (teacher.is_verified) {
      alert('Activate/deactivate is not supported by the connected backend.');
      return;
    }
    if (!confirm(`Approve ${teacher.full_name}?`)) return;
    try {
      await adminApi.approveTeacher(teacher.id);
      await loadTeachers();
    } catch (err: any) {
      alert(err.response?.data?.message || err.response?.data?.detail || 'Failed to approve teacher');
    }
  };

  const handleDelete = async (teacher: TeacherListItem) => {
    if (!confirm(`Delete ${teacher.full_name}? This will deactivate their account.`)) return;
    try {
      await adminApi.deleteTeacher(teacher.id);
      await loadTeachers();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to delete teacher');
    }
  };

  const openEdit = (t: TeacherListItem) => {
    setFormName(t.full_name);
    setFormEmail(t.email);
    setEditTeacher(t);
  };

  if (loading) {
    return <div className="flex justify-center py-24"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600" /></div>;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold text-gray-800">Teachers</h1>
        <button
          onClick={() => { resetForm(); setShowAdd(true); }}
          className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 transition-colors"
        >
          + Add Teacher
        </button>
      </div>

      {error && <div className="bg-red-100 text-red-700 p-4 rounded-lg mb-6">{error}</div>}

      {/* Created credentials modal */}
      {createdCreds && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-8 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold text-green-600 mb-4">Teacher Created Successfully!</h3>
            <p className="text-gray-600 mb-4">Share these credentials with the teacher:</p>
            <div className="bg-gray-50 rounded-lg p-4 space-y-2 mb-6">
              <p><span className="font-medium">Email:</span> {createdCreds.email}</p>
              <p><span className="font-medium">Password:</span> {createdCreds.password}</p>
            </div>
            <p className="text-sm text-amber-600 mb-4">The teacher will be required to change their password on first login.</p>
            <button onClick={resetForm} className="w-full bg-purple-600 text-white py-2 rounded-lg hover:bg-purple-700">
              Done
            </button>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      {(showAdd || editTeacher) && !createdCreds && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-8 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold text-gray-800 mb-6">
              {editTeacher ? 'Edit Teacher' : 'Add Teacher'}
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                <input
                  type="text" value={formName} onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input
                  type="email" value={formEmail} onChange={(e) => setFormEmail(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500"
                />
              </div>
              {showAdd && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Password <span className="text-gray-400">(leave blank to auto-generate)</span>
                  </label>
                  <input
                    type="text" value={formPassword} onChange={(e) => setFormPassword(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500"
                    placeholder="Auto-generate"
                  />
                </div>
              )}
            </div>
            <div className="flex space-x-3 mt-6">
              <button onClick={resetForm} className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300">
                Cancel
              </button>
              <button
                onClick={editTeacher ? handleEdit : handleAdd}
                disabled={submitting || !formName || !formEmail}
                className="flex-1 bg-purple-600 text-white py-2 rounded-lg hover:bg-purple-700 disabled:opacity-50"
              >
                {submitting ? 'Saving...' : editTeacher ? 'Update' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Class Assignment Modal */}
      {assignTeacher && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-8 max-w-lg w-full mx-4 max-h-[85vh] overflow-y-auto">
            <h3 className="text-xl font-bold text-gray-800 mb-1">Assign Classes</h3>
            <p className="text-sm text-gray-500 mb-1">{assignTeacher.full_name}</p>
            <p className="text-xs text-gray-400 mb-5">{assignTeacher.email}</p>

            {assignError && <div className="bg-red-100 text-red-700 p-3 rounded-lg mb-4 text-sm">{assignError}</div>}

            {assignLoading ? (
              <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-purple-600" /></div>
            ) : assignClasses.length === 0 ? (
              <div className="text-center py-10 text-gray-500">
                No classes exist in this school yet. Create classes first, then assign them here.
              </div>
            ) : (
              <>
                <p className="text-sm text-gray-600 mb-3">
                  Select the classes this teacher should have access to. Unchecking a class removes their access.
                </p>
                <div className="border border-gray-200 rounded-lg divide-y divide-gray-100 mb-6">
                  {assignClasses.map((cls) => {
                    const checked = selectedClassIds.has(cls.id);
                    const heldByOther = cls.current_teacher_id !== assignTeacher.id && !!cls.current_teacher_name;
                    return (
                      <label key={cls.id} className="flex items-center px-4 py-3 hover:bg-gray-50 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleClass(cls.id)}
                          className="w-4 h-4 text-purple-600 rounded border-gray-300 focus:ring-purple-500"
                        />
                        <span className="ml-3 flex-1">
                          <span className="text-sm font-medium text-gray-800">{cls.name}</span>
                          <span className="text-xs text-gray-400 ml-2">{cls.student_count} student{cls.student_count !== 1 ? 's' : ''}</span>
                          {heldByOther && (
                            <span className="block text-xs text-amber-600">Currently: {cls.current_teacher_name}</span>
                          )}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </>
            )}

            <div className="flex space-x-3">
              <button onClick={() => setAssignTeacher(null)} className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300">
                Cancel
              </button>
              <button
                onClick={saveAssignments}
                disabled={assignSaving || assignLoading}
                className="flex-1 bg-purple-600 text-white py-2 rounded-lg hover:bg-purple-700 disabled:opacity-50"
              >
                {assignSaving ? 'Saving...' : 'Save Assignments'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Teachers Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="text-left px-6 py-4 text-sm font-semibold text-gray-700">Name</th>
              <th className="text-left px-6 py-4 text-sm font-semibold text-gray-700">Email</th>
              <th className="text-center px-4 py-4 text-sm font-semibold text-gray-700">Classes</th>
              <th className="text-center px-4 py-4 text-sm font-semibold text-gray-700">Students</th>
              <th className="text-center px-4 py-4 text-sm font-semibold text-gray-700">Status</th>
              <th className="text-center px-4 py-4 text-sm font-semibold text-gray-700">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {teachers.length === 0 ? (
              <tr><td colSpan={6} className="px-6 py-12 text-center text-gray-500">No teachers found</td></tr>
            ) : (
              teachers.map((t) => (
                <tr key={t.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 font-medium text-gray-800">{t.full_name}</td>
                  <td className="px-6 py-4 text-gray-600 text-sm">{t.email}</td>
                  <td className="px-4 py-4 text-center text-gray-700">{t.class_count}</td>
                  <td className="px-4 py-4 text-center text-gray-700">{t.student_count}</td>
                  <td className="px-4 py-4 text-center">
                    <span className={`px-2 py-1 text-xs rounded-full ${t.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                      {t.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-center">
                    <div className="flex items-center justify-center space-x-2">
                      <button onClick={() => openAssign(t)} className="text-blue-600 hover:text-blue-700 text-sm font-medium">
                        Classes
                      </button>
                      <button onClick={() => openEdit(t)} className="text-purple-600 hover:text-purple-700 text-sm font-medium">
                        Edit
                      </button>
                      <button onClick={() => toggleStatus(t)} className="text-amber-600 hover:text-amber-700 text-sm font-medium">
                        {t.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                      <button onClick={() => handleDelete(t)} className="text-red-600 hover:text-red-700 text-sm font-medium">
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

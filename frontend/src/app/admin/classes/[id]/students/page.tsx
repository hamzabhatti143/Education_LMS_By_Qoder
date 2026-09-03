'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { adminApi } from '@/lib/api';
import { ClassStudentsResponse } from '@/lib/types';

export default function ClassStudentsPage() {
  const params = useParams();
  const classId = String(params.id);

  const [data, setData] = useState<ClassStudentsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showAdd, setShowAdd] = useState(false);
  const [formName, setFormName] = useState('');
  const [formRoll, setFormRoll] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdCreds, setCreatedCreds] = useState<{ email: string; password: string } | null>(null);

  useEffect(() => { loadStudents(); }, [classId]);

  const loadStudents = async () => {
    try {
      const res = await adminApi.getClassStudents(classId);
      setData(res.data);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.message || err.response?.data?.detail || 'Failed to load class students');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormName(''); setFormRoll('');
    setShowAdd(false); setCreatedCreds(null);
  };

  const handleAdd = async () => {
    if (!formName || !formRoll) return;
    setSubmitting(true);
    try {
      const res = await adminApi.createStudent({ full_name: formName, roll_no: formRoll, class_id: classId });
      setCreatedCreds({ email: res.data.email, password: res.data.initial_password });
      await loadStudents();
    } catch (err: any) {
      alert(err.response?.data?.message || err.response?.data?.detail || 'Failed to add student');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="flex justify-center py-24"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600" /></div>;
  }

  if (error) {
    return (
      <div className="text-center py-24">
        <h2 className="text-2xl font-bold text-red-600 mb-4">{error}</h2>
        <Link href="/admin/classes" className="text-purple-600 hover:text-purple-700 font-medium">← Back to Classes</Link>
      </div>
    );
  }

  const students = data?.students || [];
  const className = data?.class?.name || 'Class';

  return (
    <div>
      <nav className="flex items-center space-x-2 text-sm text-gray-600 mb-6">
        <Link href="/admin/classes" className="hover:text-purple-600">Classes</Link>
        <span>/</span>
        <span className="text-gray-800 font-medium">{className}</span>
        <span>/</span>
        <span className="text-gray-500">Students</span>
      </nav>

      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-800">{className}</h1>
          <p className="text-gray-600 mt-1">{students.length} student{students.length !== 1 ? 's' : ''} enrolled</p>
        </div>
        <button onClick={() => { resetForm(); setShowAdd(true); }} className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700">
          + Add Student
        </button>
      </div>

      {createdCreds && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-8 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold text-green-600 mb-4">Student Created!</h3>
            <div className="bg-gray-50 rounded-lg p-4 space-y-2 mb-6">
              <p><span className="font-medium">Email:</span> {createdCreds.email}</p>
              <p><span className="font-medium">Password:</span> {createdCreds.password}</p>
            </div>
            <button onClick={resetForm} className="w-full bg-purple-600 text-white py-2 rounded-lg hover:bg-purple-700">Done</button>
          </div>
        </div>
      )}

      {showAdd && !createdCreds && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-8 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold text-gray-800 mb-6">Add Student</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                <input type="text" value={formName} onChange={(e) => setFormName(e.target.value)} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Roll Number</label>
                <input type="text" value={formRoll} onChange={(e) => setFormRoll(e.target.value)} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500" />
              </div>
            </div>
            <div className="flex space-x-3 mt-6">
              <button onClick={resetForm} className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300">Cancel</button>
              <button onClick={handleAdd} disabled={submitting || !formName || !formRoll} className="flex-1 bg-purple-600 text-white py-2 rounded-lg hover:bg-purple-700 disabled:opacity-50">
                {submitting ? 'Saving...' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="text-left px-6 py-4 text-sm font-semibold text-gray-700">Roll Number</th>
              <th className="text-left px-6 py-4 text-sm font-semibold text-gray-700">Name</th>
              <th className="text-left px-6 py-4 text-sm font-semibold text-gray-700">Email</th>
              <th className="text-center px-4 py-4 text-sm font-semibold text-gray-700">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {students.length === 0 ? (
              <tr><td colSpan={4} className="px-6 py-12 text-center text-gray-500">No students enrolled</td></tr>
            ) : (
              students.map((s) => (
                <tr key={s.student_id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 font-mono text-gray-800">{s.roll_number}</td>
                  <td className="px-6 py-4 font-medium text-gray-800">{s.full_name}</td>
                  <td className="px-6 py-4 text-gray-600 text-sm">{s.email}</td>
                  <td className="px-4 py-4 text-center">
                    <span className="px-2 py-1 text-xs rounded-full bg-gray-100 text-gray-700 capitalize">{s.status || 'active'}</span>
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

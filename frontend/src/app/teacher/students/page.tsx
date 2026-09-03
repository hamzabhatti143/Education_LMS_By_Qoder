'use client';

import { useEffect, useState, useCallback } from 'react';
import { useAuthStore, resolveCurrentUser } from '@/lib/auth';
import { classes as classesApi, subjects as subjectsApi, students as studentsApi } from '@/lib/api';

interface Student {
  student_id: string;
  user_id: string;
  full_name: string;
  email: string;
  roll_number: string;
  status?: string;
}

interface ClassInfo {
  id: string;
  name: string;
}

interface SubjectInfo {
  id: string;
  name: string;
}

interface BulkResult {
  name: string;
  roll_no: string;
  email: string;
  password: string;
}

export default function StudentsPage() {
  const user = useAuthStore((state) => state.user);
  const login = useAuthStore((state) => state.login);

  const [classesList, setClassesList] = useState<ClassInfo[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [subjectsList, setSubjectsList] = useState<SubjectInfo[]>([]);
  const [studentsList, setStudentsList] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Add student modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [fullName, setFullName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [addedCredentials, setAddedCredentials] = useState<{ email: string; password: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Bulk upload
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkFile, setBulkFile] = useState<File | null>(null);
  const [bulkResults, setBulkResults] = useState<BulkResult[]>([]);
  const [bulkUploading, setBulkUploading] = useState(false);

  // Delete
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Edit
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editName, setEditName] = useState('');
  const [editRoll, setEditRoll] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      let currentUser = user;
      if (!currentUser || !currentUser.school_id) {
        currentUser = await resolveCurrentUser();
        if (currentUser) {
          login(currentUser, localStorage.getItem('access_token') || '');
        }
      }
      if (!currentUser) { window.location.href = '/login'; return; }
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
      const res = await classesApi.getAll();
      const list: ClassInfo[] = res.data || [];
      setClassesList(list);
      if (list.length > 0) {
        setSelectedClassId(list[0].id);
        await loadClassData(list[0].id);
      }
    } catch (err) {
      console.error('Failed to load classes:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadClassData = useCallback(async (classId: string) => {
    setLoadingStudents(true);
    setError('');
    try {
      const [studRes, subRes] = await Promise.all([
        studentsApi.getByClass(classId),
        subjectsApi.getByClass(classId),
      ]);
      setStudentsList(studRes.data || []);
      setSubjectsList(subRes.data || []);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load students');
    } finally {
      setLoadingStudents(false);
    }
  }, []);

  const handleClassChange = async (classId: string) => {
    setSelectedClassId(classId);
    await loadClassData(classId);
  };

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!fullName.trim() || !rollNumber.trim()) { setError('Name and roll number are required'); return; }
    if (!selectedClassId) { setError('Please select a class first'); return; }
    setSubmitting(true);
    try {
      const res = await studentsApi.addSingle({ full_name: fullName.trim(), roll_no: rollNumber.trim(), class_id: selectedClassId });
      setAddedCredentials({ email: res.data.email, password: res.data.initial_password });
      setFullName(''); setRollNumber('');
      await loadClassData(selectedClassId);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to add student');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkFile || !selectedClassId) return;
    setBulkUploading(true);
    setError('');
    try {
      const res = await studentsApi.bulkUpload(bulkFile, selectedClassId);
      setBulkResults(res.data.students || []);
      setBulkFile(null);
      setSuccessMessage(`Uploaded ${res.data.success_count} students successfully`);
      await loadClassData(selectedClassId);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Bulk upload failed');
    } finally {
      setBulkUploading(false);
    }
  };

  // The connected backend does not expose student edit/delete endpoints.
  const handleDeleteStudent = async () => {
    setError('Removing students is not supported by the connected backend.');
    setDeletingStudent(null);
  };

  const handleEditStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('Editing student details is not supported by the connected backend.');
    setEditingStudent(null);
  };

  if (loading) {
    return <div className="flex items-center justify-center py-24"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div></div>;
  }

  const selectedClass = classesList.find(c => c.id === selectedClassId);

  return (
    <div className="max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Students</h1>
          <p className="text-sm text-gray-500 mt-1">{studentsList.length} student{studentsList.length !== 1 ? 's' : ''} in {selectedClass?.name || 'selected class'}</p>
        </div>
        <div className="flex items-center space-x-3">
          <button onClick={() => { setShowBulkModal(true); setBulkResults([]); }} className="border border-purple-600 text-purple-600 px-4 py-2 rounded-lg hover:bg-purple-50 flex items-center text-sm">
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
            Bulk Upload
          </button>
          <button onClick={() => { setShowAddModal(true); setAddedCredentials(null); setError(''); }} className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 flex items-center text-sm">
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
            Add Student
          </button>
        </div>
      </div>

      {error && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">{error}<button onClick={() => setError('')} className="float-right font-bold">×</button></div>}
      {successMessage && <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4">{successMessage}<button onClick={() => setSuccessMessage('')} className="float-right font-bold">×</button></div>}

      {/* Class Selector */}
      <div className="bg-white rounded-xl shadow-sm p-4 border border-gray-100 mb-6">
        <div className="flex items-center space-x-4">
          <label className="text-sm font-medium text-gray-700 whitespace-nowrap">Select Class:</label>
          <div className="flex flex-wrap gap-2">
            {classesList.map(cls => (
              <button
                key={cls.id}
                onClick={() => handleClassChange(cls.id)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${selectedClassId === cls.id ? 'bg-purple-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
              >
                {cls.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Students Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        {loadingStudents ? (
          <div className="flex items-center justify-center py-16"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div></div>
        ) : studentsList.length === 0 ? (
          <div className="text-center py-16">
            <svg className="w-16 h-16 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
            <h3 className="text-lg font-semibold text-gray-700 mb-2">No students yet</h3>
            <p className="text-gray-500 mb-4">Add students to {selectedClass?.name || 'this class'} to get started</p>
            <button onClick={() => setShowAddModal(true)} className="bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700">Add First Student</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">#</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Name</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Roll No.</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Login Email</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {studentsList.map((student, idx) => (
                  <tr key={student.student_id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 text-sm text-gray-500">{idx + 1}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center">
                        <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center mr-3 text-purple-700 font-semibold text-sm">
                          {student.full_name[0]?.toUpperCase()}
                        </div>
                        <span className="text-sm font-medium text-gray-800">{student.full_name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600 font-mono">{student.roll_number}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{student.email}</td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700 capitalize">{student.status || 'active'}</span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button onClick={() => { setEditingStudent(student); setEditName(student.full_name); setEditRoll(student.roll_number); setEditEmail(student.email); setError(''); }} className="text-blue-500 hover:text-blue-700 hover:bg-blue-50 p-1 rounded-lg mr-1" aria-label="Edit student">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                      </button>
                      <button onClick={() => setDeletingStudent(student)} className="text-red-500 hover:text-red-700 hover:bg-red-50 p-1 rounded-lg" aria-label="Remove student">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Student Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-gray-800">Add New Student</h2>
              <button onClick={() => { setShowAddModal(false); setAddedCredentials(null); setError(''); }} className="text-gray-400 hover:text-gray-600">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            {addedCredentials ? (
              <div>
                <div className="flex items-center justify-center w-12 h-12 rounded-full bg-green-100 mx-auto mb-4">
                  <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-800 text-center mb-4">Student Added!</h3>
                <div className="bg-gray-50 rounded-lg p-4 space-y-3 mb-6">
                  <p className="text-sm text-gray-600"><span className="font-medium">Login Email:</span> {addedCredentials.email}</p>
                  <p className="text-sm text-gray-600"><span className="font-medium">Initial Password:</span> <span className="font-mono bg-yellow-100 px-2 py-0.5 rounded">{addedCredentials.password}</span></p>
                  <p className="text-xs text-gray-500 mt-2">Share these credentials with the student. They will be asked to change their password on first login.</p>
                </div>
                <div className="flex space-x-3">
                  <button onClick={() => setAddedCredentials(null)} className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">Add Another</button>
                  <button onClick={() => { setShowAddModal(false); setAddedCredentials(null); }} className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700">Done</button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleAddStudent}>
                {error && <div className="bg-red-100 border border-red-400 text-red-700 px-3 py-2 rounded mb-4 text-sm">{error}</div>}
                <div className="space-y-4 mb-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                    <input type="text" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="e.g., Ahmed Ali" className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent" required autoFocus />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Roll Number</label>
                    <input type="text" value={rollNumber} onChange={e => setRollNumber(e.target.value)} placeholder="e.g., 2024-001" className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent" required />
                    <p className="text-xs text-gray-400 mt-1">This will be used to generate the student's login email.</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Class</label>
                    <select value={selectedClassId || ''} onChange={e => setSelectedClassId(e.target.value)} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent" required>
                      {classesList.map(cls => <option key={cls.id} value={cls.id}>{cls.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="flex space-x-3">
                  <button type="button" onClick={() => setShowAddModal(false)} className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">Cancel</button>
                  <button type="submit" disabled={submitting} className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50">{submitting ? 'Adding...' : 'Add Student'}</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Bulk Upload Modal */}
      {showBulkModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 max-h-screen overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-gray-800">Bulk Upload Students</h2>
              <button onClick={() => setShowBulkModal(false)} className="text-gray-400 hover:text-gray-600">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            {bulkResults.length > 0 ? (
              <div>
                <div className="flex items-center justify-center w-12 h-12 rounded-full bg-green-100 mx-auto mb-4">
                  <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                </div>
                <h3 className="text-lg font-semibold text-center mb-4">{bulkResults.length} students uploaded</h3>
                <div className="bg-gray-50 rounded-lg divide-y divide-gray-200 max-h-64 overflow-y-auto mb-6">
                  {bulkResults.map((s, i) => (
                    <div key={i} className="px-4 py-3">
                      <p className="text-sm font-medium text-gray-800">{s.name} <span className="text-gray-500 font-normal">({s.roll_no})</span></p>
                      <p className="text-xs text-gray-500">{s.email} — <span className="font-mono bg-yellow-100 px-1 rounded">{s.password}</span></p>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-gray-500 text-center mb-4">Save these credentials before closing — passwords won't be shown again.</p>
                <button onClick={() => setShowBulkModal(false)} className="w-full px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700">Done</button>
              </div>
            ) : (
              <form onSubmit={handleBulkUpload}>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                  <p className="text-sm text-blue-800 font-medium mb-1">Excel File Format</p>
                  <p className="text-xs text-blue-700">Your Excel file must have two columns: <code className="bg-blue-100 px-1 rounded">full_name</code> and <code className="bg-blue-100 px-1 rounded">roll_no</code></p>
                </div>
                <div className="space-y-4 mb-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Class</label>
                    <select value={selectedClassId || ''} onChange={e => setSelectedClassId(e.target.value)} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent">
                      {classesList.map(cls => <option key={cls.id} value={cls.id}>{cls.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Excel File (.xlsx)</label>
                    <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-purple-400 transition-colors">
                      <svg className="w-10 h-10 text-gray-400 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
                      {bulkFile ? (
                        <p className="text-sm text-purple-600 font-medium">{bulkFile.name}</p>
                      ) : (
                        <p className="text-sm text-gray-500">Click to select or drag & drop</p>
                      )}
                      <input type="file" accept=".xlsx,.xls" onChange={e => setBulkFile(e.target.files?.[0] || null)} className="absolute inset-0 opacity-0 cursor-pointer w-full h-full" style={{position: 'absolute'}} />
                    </div>
                    <div className="relative mt-2">
                      <input type="file" accept=".xlsx,.xls" onChange={e => setBulkFile(e.target.files?.[0] || null)} className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-purple-50 file:text-purple-700 hover:file:bg-purple-100" />
                    </div>
                  </div>
                </div>
                {error && <div className="bg-red-100 border border-red-400 text-red-700 px-3 py-2 rounded mb-4 text-sm">{error}</div>}
                <div className="flex space-x-3">
                  <button type="button" onClick={() => setShowBulkModal(false)} className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">Cancel</button>
                  <button type="submit" disabled={!bulkFile || bulkUploading} className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50">{bulkUploading ? 'Uploading...' : 'Upload'}</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Edit Student Modal */}
      {editingStudent && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-gray-800">Edit Student</h2>
              <button onClick={() => setEditingStudent(null)} className="text-gray-400 hover:text-gray-600">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <form onSubmit={handleEditStudent}>
              <div className="space-y-4 mb-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                  <input type="text" value={editName} onChange={e => setEditName(e.target.value)} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent" required autoFocus />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Roll Number</label>
                  <input type="text" value={editRoll} onChange={e => setEditRoll(e.target.value)} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent" required />
                  <p className="text-xs text-gray-400 mt-1">Current login email: <span className="font-mono">{editEmail}</span>. Changing the roll number will change the student's login email.</p>
                </div>
              </div>
              <div className="flex space-x-3">
                <button type="button" onClick={() => setEditingStudent(null)} className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">Cancel</button>
                <button type="submit" disabled={saving} className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50">{saving ? 'Saving...' : 'Save Changes'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deletingStudent && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-center w-12 h-12 rounded-full bg-red-100 mx-auto mb-4">
              <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
            </div>
            <h2 className="text-xl font-bold text-center mb-2">Remove Student</h2>
            <p className="text-gray-600 text-center mb-6">Remove <span className="font-semibold">{deletingStudent.full_name}</span> from this class? Their account will be deactivated.</p>
            <div className="flex space-x-3">
              <button onClick={() => setDeletingStudent(null)} className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">Cancel</button>
              <button onClick={handleDeleteStudent} disabled={deleting} className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50">{deleting ? 'Removing...' : 'Remove'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

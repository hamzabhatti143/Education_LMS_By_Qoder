'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useAuthStore, resolveCurrentUser } from '@/lib/auth';
import { classes as classesApi, subjects as subjectsApi, content as contentApi } from '@/lib/api';

interface ClassInfo { id: string; name: string; }
interface SubjectInfo { id: string; name: string; }
interface ContentItem {
  id: string;
  title: string;
  chapter_name: string | null;
  file_type: string;
  subject_id: string;
  subject_name: string;
  is_published: boolean;
  is_processed: boolean;
  processing_status: string;
  processing_error: string | null;
  created_at: string;
}

const STATUS_COLORS: Record<string, string> = {
  done: 'bg-green-100 text-green-700',
  processing: 'bg-blue-100 text-blue-700',
  pending: 'bg-yellow-100 text-yellow-700',
  failed: 'bg-red-100 text-red-700',
};

const FILE_ICONS: Record<string, string> = {
  pdf: '📄', docx: '📝', doc: '📝', jpg: '🖼️', jpeg: '🖼️', png: '🖼️',
};

export default function ContentPage() {
  const user = useAuthStore((state) => state.user);
  const login = useAuthStore((state) => state.login);

  const [classesList, setClassesList] = useState<ClassInfo[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [subjectsList, setSubjectsList] = useState<SubjectInfo[]>([]);
  const [contentList, setContentList] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingContent, setLoadingContent] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Upload form
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadChapter, setUploadChapter] = useState('');
  const [uploadSubjectId, setUploadSubjectId] = useState<string | ''>('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ content_id: string; status: string } | null>(null);

  // Delete
  const [deletingContent, setDeletingContent] = useState<ContentItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Filter
  const [filterSubject, setFilterSubject] = useState<string | 'all'>('all');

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
    setLoadingContent(true);
    setError('');
    try {
      const [contentRes, subjectsRes] = await Promise.all([
        contentApi.getByClass(classId),
        subjectsApi.getByClass(classId),
      ]);
      setContentList(contentRes.data || []);
      setSubjectsList(subjectsRes.data || []);
      setFilterSubject('all');
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load content');
    } finally {
      setLoadingContent(false);
    }
  }, []);

  const handleClassChange = async (classId: string) => {
    setSelectedClassId(classId);
    await loadClassData(classId);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile || !uploadSubjectId || !selectedClassId) {
      setError('Please select a file, subject, and class'); return;
    }
    setUploading(true);
    setError('');
    try {
      const res = await contentApi.upload(uploadFile, {
        title: uploadTitle || uploadFile.name,
        chapter_name: uploadChapter || undefined,
        subject_id: String(uploadSubjectId),
        class_id: selectedClassId,
      });
      const { content_id } = res.data;
      setUploadProgress({ content_id, status: 'pending' });

      // Poll status
      setUploadTitle('');
      setUploadChapter('');
      setUploadSubjectId('');
      setUploadFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';

      await loadClassData(selectedClassId);
      setSuccessMessage('File uploaded. Processing in background — refresh to see updated status.');
      setShowUploadModal(false);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleTogglePublish = async (item: ContentItem) => {
    try {
      await contentApi.publish(item.id);
      setContentList(prev => prev.map(c => c.id === item.id ? { ...c, is_published: !c.is_published } : c));
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to update publish status');
    }
  };

  const handleDeleteContent = async () => {
    if (!deletingContent) return;
    setDeleting(true);
    try {
      await contentApi.remove(deletingContent.id);
      setDeletingContent(null);
      setContentList(prev => prev.filter(c => c.id !== deletingContent.id));
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to delete content');
    } finally {
      setDeleting(false);
    }
  };

  const filteredContent = filterSubject === 'all' ? contentList : contentList.filter(c => c.subject_id === filterSubject);

  if (loading) {
    return <div className="flex items-center justify-center py-24"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div></div>;
  }

  const selectedClass = classesList.find(c => c.id === selectedClassId);

  return (
    <div className="max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Content Upload</h1>
          <p className="text-sm text-gray-500 mt-1">{filteredContent.length} file{filteredContent.length !== 1 ? 's' : ''} in {selectedClass?.name || 'selected class'}</p>
        </div>
        <button
          onClick={() => { setShowUploadModal(true); setError(''); setUploadProgress(null); }}
          className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 flex items-center text-sm"
        >
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
          Upload Content
        </button>
      </div>

      {error && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">{error}<button onClick={() => setError('')} className="float-right font-bold">×</button></div>}
      {successMessage && <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4">{successMessage}<button onClick={() => setSuccessMessage('')} className="float-right font-bold">×</button></div>}

      {/* Class + Subject Filters */}
      <div className="bg-white rounded-xl shadow-sm p-4 border border-gray-100 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex items-center space-x-3">
            <label className="text-sm font-medium text-gray-700 whitespace-nowrap">Class:</label>
            <div className="flex flex-wrap gap-2">
              {classesList.map(cls => (
                <button key={cls.id} onClick={() => handleClassChange(cls.id)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${selectedClassId === cls.id ? 'bg-purple-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
                  {cls.name}
                </button>
              ))}
            </div>
          </div>
          {subjectsList.length > 0 && (
            <div className="flex items-center space-x-3">
              <label className="text-sm font-medium text-gray-700 whitespace-nowrap">Subject:</label>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => setFilterSubject('all')}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${filterSubject === 'all' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
                  All
                </button>
                {subjectsList.map(sub => (
                  <button key={sub.id} onClick={() => setFilterSubject(sub.id)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${filterSubject === sub.id ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
                    {sub.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Content Grid */}
      {loadingContent ? (
        <div className="flex items-center justify-center py-16"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div></div>
      ) : filteredContent.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm p-12 text-center border border-gray-100">
          <svg className="w-20 h-20 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
          <h3 className="text-lg font-semibold text-gray-700 mb-2">No content yet</h3>
          <p className="text-gray-500 mb-4">Upload PDFs, Word documents, or images for your students</p>
          <button onClick={() => setShowUploadModal(true)} className="bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700">Upload First File</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredContent.map(item => (
            <div key={item.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between">
                <div className="flex items-center flex-1 min-w-0">
                  <span className="text-2xl mr-3 flex-shrink-0">{FILE_ICONS[item.file_type] || '📄'}</span>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-gray-800 truncate">{item.title}</h3>
                    {item.chapter_name && <p className="text-xs text-gray-500 truncate">Chapter: {item.chapter_name}</p>}
                    <p className="text-xs text-purple-600 font-medium mt-0.5">{item.subject_name}</p>
                  </div>
                </div>
                <div className="flex items-center space-x-2 ml-3 flex-shrink-0">
                  <button onClick={() => handleTogglePublish(item)} title={item.is_published ? 'Unpublish' : 'Publish'}
                    className={`p-1.5 rounded-lg transition-colors ${item.is_published ? 'text-green-600 bg-green-50 hover:bg-green-100' : 'text-gray-400 hover:text-green-600 hover:bg-green-50'}`}>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      {item.is_published
                        ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      }
                    </svg>
                  </button>
                  <button onClick={() => setDeletingContent(item)} className="p-1.5 rounded-lg text-red-400 hover:text-red-600 hover:bg-red-50 transition-colors">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
                <div className="flex items-center space-x-2">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[item.processing_status] || 'bg-gray-100 text-gray-600'}`}>
                    {item.processing_status === 'done' ? 'Processed' : item.processing_status === 'processing' ? 'Processing...' : item.processing_status === 'failed' ? 'Failed' : 'Pending'}
                  </span>
                  {item.is_published && <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">Published</span>}
                </div>
                <span className="text-xs text-gray-400 uppercase font-medium">{item.file_type}</span>
              </div>

              {item.processing_status === 'failed' && item.processing_error && (
                <p className="text-xs text-red-500 mt-2 truncate" title={item.processing_error}>Error: {item.processing_error}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-gray-800">Upload Content</h2>
              <button onClick={() => setShowUploadModal(false)} className="text-gray-400 hover:text-gray-600">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            {subjectsList.length === 0 ? (
              <div className="text-center py-6">
                <p className="text-gray-600 mb-4">No subjects found for this class. Add subjects first before uploading content.</p>
                <a href="/teacher/classes" className="text-purple-600 hover:underline text-sm font-medium">Go to Classes → Add Subjects</a>
              </div>
            ) : (
              <form onSubmit={handleUpload}>
                {error && <div className="bg-red-100 border border-red-400 text-red-700 px-3 py-2 rounded mb-4 text-sm">{error}</div>}
                <div className="space-y-4 mb-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Class</label>
                    <select value={selectedClassId || ''} onChange={e => { setSelectedClassId(e.target.value); loadClassData(e.target.value); }}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent">
                      {classesList.map(cls => <option key={cls.id} value={cls.id}>{cls.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Subject <span className="text-red-500">*</span></label>
                    <select value={uploadSubjectId} onChange={e => setUploadSubjectId(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent" required>
                      <option value="">Select subject…</option>
                      {subjectsList.map(sub => <option key={sub.id} value={sub.id}>{sub.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Title <span className="text-gray-400 font-normal">(optional — uses filename if empty)</span></label>
                    <input type="text" value={uploadTitle} onChange={e => setUploadTitle(e.target.value)}
                      placeholder="e.g., Chapter 1 - Photosynthesis"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Chapter Name <span className="text-gray-400 font-normal">(optional)</span></label>
                    <input type="text" value={uploadChapter} onChange={e => setUploadChapter(e.target.value)}
                      placeholder="e.g., Chapter 3"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">File <span className="text-red-500">*</span></label>
                    <input ref={fileInputRef} type="file" accept=".pdf,.docx,.doc,.jpg,.jpeg,.png"
                      onChange={e => setUploadFile(e.target.files?.[0] || null)}
                      className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-purple-50 file:text-purple-700 hover:file:bg-purple-100" required />
                    <p className="text-xs text-gray-400 mt-1">Supported: PDF, DOCX, DOC, JPG, PNG</p>
                  </div>
                </div>
                <div className="flex space-x-3">
                  <button type="button" onClick={() => setShowUploadModal(false)} className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">Cancel</button>
                  <button type="submit" disabled={uploading || !uploadFile} className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50">
                    {uploading ? (
                      <span className="flex items-center justify-center">
                        <svg className="animate-spin w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
                        Uploading…
                      </span>
                    ) : 'Upload'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deletingContent && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-center w-12 h-12 rounded-full bg-red-100 mx-auto mb-4">
              <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
            </div>
            <h2 className="text-xl font-bold text-center mb-2">Delete Content</h2>
            <p className="text-gray-600 text-center mb-6">Delete <span className="font-semibold">{deletingContent.title}</span>? This cannot be undone.</p>
            <div className="flex space-x-3">
              <button onClick={() => setDeletingContent(null)} className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">Cancel</button>
              <button onClick={handleDeleteContent} disabled={deleting} className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50">{deleting ? 'Deleting...' : 'Delete'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

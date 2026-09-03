'use client';

import { useEffect, useState } from 'react';
import { adminApi } from '@/lib/api';
import { SchoolSettings } from '@/lib/types';

export default function SettingsPage() {
  const [school, setSchool] = useState<SchoolSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [schoolForm, setSchoolForm] = useState({ name: '', institution_type: '', teacher_auto_approve: false });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => { loadSchool(); }, []);

  const loadSchool = async () => {
    try {
      const res = await adminApi.getSchool();
      setSchool(res.data);
      setSchoolForm({
        name: res.data.name,
        institution_type: res.data.institution_type || '',
        teacher_auto_approve: res.data.teacher_auto_approve,
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSchoolSave = async () => {
    setSaving(true);
    setMessage({ type: '', text: '' });
    try {
      await adminApi.updateSchool({
        name: schoolForm.name,
        institution_type: schoolForm.institution_type || undefined,
        teacher_auto_approve: schoolForm.teacher_auto_approve,
      });
      setMessage({ type: 'success', text: 'School settings updated successfully' });
      await loadSchool();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.response?.data?.detail || 'Failed to update settings' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="flex justify-center py-24"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600" /></div>;
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-bold text-gray-800 mb-8">Settings</h1>

      {message.text && (
        <div className={`p-4 rounded-lg mb-6 ${
          message.type === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
        }`}>
          {message.text}
        </div>
      )}

      {/* School Settings */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-8">
        <h2 className="text-xl font-bold text-gray-800 mb-6">School Information</h2>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">School Name</label>
            <input
              type="text" value={schoolForm.name}
              onChange={(e) => setSchoolForm({ ...schoolForm, name: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Institution Type</label>
            <input
              type="text" value={schoolForm.institution_type}
              onChange={(e) => setSchoolForm({ ...schoolForm, institution_type: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500"
              placeholder="e.g. High School, College"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">School Code</label>
            <input type="text" value={school?.code || ''} disabled
              className="w-full px-3 py-2 border rounded-lg bg-gray-50 text-gray-500"
            />
            <p className="text-xs text-gray-500 mt-1">Cannot be changed</p>
          </div>
          <div className="flex items-center">
            <input
              type="checkbox" id="auto_approve" checked={schoolForm.teacher_auto_approve}
              onChange={(e) => setSchoolForm({ ...schoolForm, teacher_auto_approve: e.target.checked })}
              className="w-4 h-4 text-purple-600 border-gray-300 rounded focus:ring-purple-500"
            />
            <label htmlFor="auto_approve" className="ml-2 text-sm text-gray-700">
              Auto-approve teacher registrations
            </label>
          </div>
          <button
            onClick={handleSchoolSave}
            disabled={saving}
            className="bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

    </div>
  );
}

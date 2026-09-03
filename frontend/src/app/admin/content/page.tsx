'use client';

import Link from 'next/link';

// The deployed backend does not expose a school-wide content listing for admins;
// content is uploaded and managed by teachers within their classes/subjects.
export default function AdminContentPage() {
  return (
    <div className="max-w-xl mx-auto text-center py-20">
      <h1 className="text-2xl font-bold text-gray-800 mb-2">Content</h1>
      <p className="text-gray-500 mb-6">
        Content is managed by teachers within each class and subject on the connected backend.
      </p>
      <Link href="/admin/dashboard" className="text-purple-600 font-medium hover:text-purple-700">← Back to dashboard</Link>
    </div>
  );
}

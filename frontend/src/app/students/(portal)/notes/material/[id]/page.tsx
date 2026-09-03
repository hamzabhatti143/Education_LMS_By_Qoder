'use client';

import Link from 'next/link';

export default function MaterialUnavailablePage() {
  return (
    <div className="max-w-xl mx-auto text-center py-20">
      <h1 className="text-2xl font-bold text-gray-800 mb-2">Study material</h1>
      <p className="text-gray-500 mb-6">This feature isn&apos;t available on the connected backend yet.</p>
      <Link href="/students/dashboard" className="text-purple-600 font-medium hover:text-purple-700">← Back to dashboard</Link>
    </div>
  );
}

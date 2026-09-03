'use client';

import Link from 'next/link';

export default function SubjectDetailUnavailablePage() {
  return (
    <div className="max-w-xl mx-auto text-center py-20">
      <h1 className="text-2xl font-bold text-gray-800 mb-2">Subject</h1>
      <p className="text-gray-500 mb-6">
        Detailed subject view isn&apos;t available on the connected backend yet. Use the AI Tutor to study this subject.
      </p>
      <Link href="/students/ai-tutor" className="text-purple-600 font-medium hover:text-purple-700">Go to AI Tutor →</Link>
    </div>
  );
}

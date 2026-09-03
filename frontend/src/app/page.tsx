import Link from 'next/link';

const features = [
  {
    title: 'AI Tutor, 24/7',
    desc: 'Students chat with a subject-aware tutor grounded in their own class material — instant help, any time.',
    color: 'bg-purple-100 text-purple-600',
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 4v-4z" />
    ),
  },
  {
    title: 'Auto Quizzes & Summaries',
    desc: 'Upload a PDF, DOCX, or image and the platform generates practice quizzes and revision notes automatically.',
    color: 'bg-blue-100 text-blue-600',
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
    ),
  },
  {
    title: 'Smart Content Pipeline',
    desc: 'Text extraction with OCR, indexed into a vector store so answers come straight from real course content.',
    color: 'bg-green-100 text-green-600',
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
    ),
  },
  {
    title: 'Role-Based Access',
    desc: 'Admins, teachers, and students each get a tailored portal. Teachers only ever see their assigned classes.',
    color: 'bg-pink-100 text-pink-600',
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 008 4.07M3 15.364c.64-1.319 1-2.8 1-4.364 0-1.457.39-2.823 1.07-4" />
    ),
  },
  {
    title: 'Class Management',
    desc: 'Create classes and subjects, enrol students in bulk, and generate login credentials in a few clicks.',
    color: 'bg-orange-100 text-orange-600',
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
    ),
  },
  {
    title: 'Multi-School & Secure',
    desc: 'Every school is fully isolated. JWT auth and server-side checks keep data from ever crossing boundaries.',
    color: 'bg-indigo-100 text-indigo-600',
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
    ),
  },
];

const steps = [
  { n: '1', title: 'Upload material', desc: 'Teachers add PDFs, docs, or images to a class and subject.' },
  { n: '2', title: 'AI processes it', desc: 'Text is extracted, embedded, and turned into quizzes & summaries.' },
  { n: '3', title: 'Students learn', desc: 'Learners practice and ask the AI tutor about their own content.' },
];

const roles = [
  {
    title: 'School Admin',
    desc: 'Onboard teachers, create classes and subjects, enrol students, and assign classes to teachers.',
    accent: 'from-purple-500 to-indigo-500',
    href: '/register',
    cta: 'Register your school',
  },
  {
    title: 'Teacher',
    desc: 'Manage only your assigned classes, upload content, and track your students in one clean dashboard.',
    accent: 'from-blue-500 to-cyan-500',
    href: '/login',
    cta: 'Teacher login',
  },
  {
    title: 'Student',
    desc: 'Study your subjects, take auto-generated quizzes, and get instant help from the AI tutor.',
    accent: 'from-pink-500 to-rose-500',
    href: '/students/login',
    cta: 'Student login',
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-white text-gray-900">
      {/* Nav */}
      <header className="sticky top-0 z-30 backdrop-blur bg-white/80 border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center text-white font-extrabold">
              E
            </div>
            <span className="text-lg font-extrabold tracking-tight">
              Edu<span className="text-purple-600">Platform</span>
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-gray-600">
            <a href="#features" className="hover:text-gray-900">Features</a>
            <a href="#how" className="hover:text-gray-900">How it works</a>
            <a href="#roles" className="hover:text-gray-900">For schools</a>
          </nav>
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-sm font-medium text-gray-700 hover:text-gray-900 px-3 py-2">
              Log in
            </Link>
            <Link
              href="/register"
              className="text-sm font-semibold bg-gray-900 text-white px-4 py-2 rounded-lg hover:bg-gray-800 transition-colors"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10">
          <div className="absolute -top-24 right-0 w-[36rem] h-[36rem] bg-purple-200/40 rounded-full blur-3xl" />
          <div className="absolute top-40 -left-24 w-[30rem] h-[30rem] bg-blue-200/40 rounded-full blur-3xl" />
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-20 pb-24 text-center">
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-purple-700 bg-purple-100 px-3 py-1 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-600" />
            AI-Powered Learning Management System
          </span>
          <h1 className="mt-6 text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.05]">
            Turn any material into
            <br className="hidden sm:block" />
            <span className="bg-gradient-to-r from-purple-600 via-blue-600 to-pink-500 bg-clip-text text-transparent">
              {' '}interactive learning
            </span>
          </h1>
          <p className="mt-6 max-w-2xl mx-auto text-lg text-gray-600 leading-relaxed">
            EduPlatform gives every school an AI tutor, automatic quizzes and summaries, and
            secure role-based portals — so teachers save time and students learn faster.
          </p>
          <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/register"
              className="w-full sm:w-auto bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold px-7 py-3 rounded-xl shadow-lg shadow-purple-600/20 hover:opacity-95 transition"
            >
              Register your school
            </Link>
            <Link
              href="/login"
              className="w-full sm:w-auto bg-white text-gray-800 font-semibold px-7 py-3 rounded-xl border border-gray-200 hover:border-gray-300 hover:bg-gray-50 transition"
            >
              Log in
            </Link>
          </div>
          <p className="mt-4 text-sm text-gray-400">
            Student?{' '}
            <Link href="/students/login" className="text-purple-600 font-medium hover:text-purple-700">
              Sign in here
            </Link>
          </p>

          {/* Stats */}
          <div className="mt-16 grid grid-cols-3 max-w-2xl mx-auto gap-4">
            {[
              ['Hours → Minutes', 'Quiz & note creation'],
              ['24/7', 'AI tutoring'],
              ['3 roles', 'Admin · Teacher · Student'],
            ].map(([big, small]) => (
              <div key={small} className="rounded-2xl border border-gray-100 bg-white/70 p-5">
                <div className="text-xl sm:text-2xl font-extrabold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
                  {big}
                </div>
                <div className="mt-1 text-xs text-gray-500">{small}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 bg-gray-50 border-y border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Everything a modern classroom needs</h2>
            <p className="mt-4 text-gray-600">One platform for content, practice, tutoring, and administration.</p>
          </div>
          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f) => (
              <div key={f.title} className="bg-white rounded-2xl border border-gray-100 p-6 hover:shadow-md transition-shadow">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${f.color}`}>
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">{f.icon}</svg>
                </div>
                <h3 className="mt-5 text-lg font-bold text-gray-900">{f.title}</h3>
                <p className="mt-2 text-sm text-gray-600 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">From a raw file to real learning</h2>
            <p className="mt-4 text-gray-600">Three simple steps — the AI does the heavy lifting.</p>
          </div>
          <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-8">
            {steps.map((s, i) => (
              <div key={s.n} className="relative text-center">
                <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-600 to-blue-600 text-white text-xl font-extrabold flex items-center justify-center shadow-lg shadow-purple-600/20">
                  {s.n}
                </div>
                {i < steps.length - 1 && (
                  <div className="hidden md:block absolute top-7 left-[calc(50%+3rem)] right-[-2rem] h-px bg-gradient-to-r from-purple-200 to-transparent" />
                )}
                <h3 className="mt-5 text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-sm text-gray-600 max-w-xs mx-auto">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Roles */}
      <section id="roles" className="py-20 bg-gray-50 border-y border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Built for everyone in the school</h2>
            <p className="mt-4 text-gray-600">A dedicated experience for each role.</p>
          </div>
          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
            {roles.map((r) => (
              <div key={r.title} className="bg-white rounded-2xl border border-gray-100 overflow-hidden hover:shadow-md transition-shadow">
                <div className={`h-2 bg-gradient-to-r ${r.accent}`} />
                <div className="p-7">
                  <h3 className="text-xl font-bold text-gray-900">{r.title}</h3>
                  <p className="mt-3 text-sm text-gray-600 leading-relaxed">{r.desc}</p>
                  <Link href={r.href} className="mt-5 inline-flex items-center gap-1 text-purple-600 font-semibold text-sm hover:text-purple-700">
                    {r.cta}
                    <span aria-hidden>→</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-purple-600 via-indigo-600 to-blue-600 px-8 py-14 text-center text-white">
            <div className="absolute -top-16 -right-10 w-64 h-64 bg-white/10 rounded-full blur-2xl" />
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Ready to modernize your school?</h2>
            <p className="mt-4 text-purple-100 max-w-xl mx-auto">
              Register in minutes and start turning your teaching material into interactive learning today.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3">
              <Link href="/register" className="bg-white text-purple-700 font-semibold px-7 py-3 rounded-xl hover:bg-purple-50 transition">
                Register your school
              </Link>
              <Link href="/login" className="bg-white/10 text-white font-semibold px-7 py-3 rounded-xl border border-white/30 hover:bg-white/20 transition">
                Log in
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center text-white font-extrabold text-sm">
              E
            </div>
            <span className="font-bold">Edu<span className="text-purple-600">Platform</span></span>
          </div>
          <p className="text-sm text-gray-500">AI-powered learning management for modern schools.</p>
          <div className="flex items-center gap-6 text-sm text-gray-500">
            <Link href="/login" className="hover:text-gray-900">Log in</Link>
            <Link href="/register" className="hover:text-gray-900">Register</Link>
            <Link href="/students/login" className="hover:text-gray-900">Students</Link>
          </div>
        </div>
        <div className="text-center text-xs text-gray-400 pb-8">
          © {new Date().getFullYear()} EduPlatform. All rights reserved.
        </div>
      </footer>
    </div>
  );
}

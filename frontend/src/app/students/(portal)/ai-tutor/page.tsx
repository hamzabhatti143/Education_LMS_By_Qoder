'use client';

import { useEffect, useState, useRef } from 'react';
import { chatApi } from '@/lib/api';

interface SubjectItem { id: string; name: string }
interface Msg { role: 'user' | 'assistant'; content: string }

function extractReply(data: any): string {
  if (!data) return '';
  return (
    data.reply || data.message || data.response || data.answer ||
    data.content || (typeof data === 'string' ? data : '') || ''
  );
}

export default function AiTutorPage() {
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [subjectId, setSubjectId] = useState<string>('');
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatApi.subjects()
      .then((r) => {
        const subs: SubjectItem[] = r.data || [];
        setSubjects(subs);
        if (subs.length) setSubjectId(subs[0].id);
      })
      .catch(() => setSubjects([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    setError('');
    setMessages((m) => [...m, { role: 'user', content: text }]);
    setInput('');
    setSending(true);
    try {
      const res = await chatApi.sendMessage(text, subjectId || undefined, sessionId);
      const data = res.data || {};
      if (data.session_id) setSessionId(String(data.session_id));
      setMessages((m) => [...m, { role: 'assistant', content: extractReply(data) || '…' }]);
    } catch (err: any) {
      const detail = err.response?.data?.message || err.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : 'Failed to send message.');
      setMessages((m) => [...m, { role: 'assistant', content: 'Sorry, I could not respond right now.' }]);
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return <div className="flex justify-center py-24"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600" /></div>;
  }

  return (
    <div className="max-w-3xl mx-auto flex flex-col h-[calc(100vh-8rem)]">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold text-gray-800">AI Tutor</h1>
        {subjects.length > 0 && (
          <select
            value={subjectId}
            onChange={(e) => { setSubjectId(e.target.value); setSessionId(undefined); setMessages([]); }}
            className="px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-purple-500"
          >
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
      </div>

      {subjects.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-gray-500 flex-1">
          No subjects assigned yet. Ask your teacher to assign subjects so you can start studying.
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto bg-white rounded-xl border border-gray-100 p-4 space-y-3">
            {messages.length === 0 && (
              <p className="text-gray-400 text-center py-10">Ask a question about your subject to get started.</p>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] px-4 py-2 rounded-2xl text-sm whitespace-pre-wrap ${
                  m.role === 'user' ? 'bg-purple-600 text-white' : 'bg-gray-100 text-gray-800'
                }`}>{m.content}</div>
              </div>
            ))}
            {sending && <div className="text-gray-400 text-sm">Tutor is typing…</div>}
            <div ref={endRef} />
          </div>

          {error && <div className="bg-red-100 text-red-700 p-2 rounded-lg mt-2 text-sm">{error}</div>}

          <form onSubmit={send} className="mt-3 flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your question…"
              className="flex-1 px-4 py-2.5 border rounded-lg focus:ring-2 focus:ring-purple-500"
            />
            <button type="submit" disabled={sending || !input.trim()} className="bg-purple-600 text-white px-5 rounded-lg hover:bg-purple-700 disabled:opacity-50">
              Send
            </button>
          </form>
        </>
      )}
    </div>
  );
}

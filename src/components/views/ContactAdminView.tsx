import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch, authorizedFileUrl } from '../../lib/api.ts';

type ContactMessage = {
  id: number;
  subject: string;
  body: string;
  sender_role: string;
  status: 'new' | 'in_progress' | 'replied';
  reply?: string | null;
  attachment_path?: string | null;
  created_at: string;
  updated_at: string;
};

interface Props { role: 'manager' | 'employee' }

function getContactClientId(): string {
  const key = 'transcar_contact_client_id';
  const existing = localStorage.getItem(key);
  if (existing && /^[a-zA-Z0-9-]{8,80}$/.test(existing)) return existing;
  const created = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `device-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  localStorage.setItem(key, created);
  return created;
}

const statusLabels: Record<string, string> = {
  new: 'جديدة',
  in_progress: 'قيد المعالجة',
  replied: 'تم الرد',
};

export const ContactAdminView: React.FC<Props> = ({ role }) => {
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadMessages = useCallback(async () => {
    try {
      const clientId = getContactClientId();
      const data = await apiFetch<{ messages: ContactMessage[] }>(`/api/contact/messages?clientId=${encodeURIComponent(clientId)}`);
      setMessages(data.messages || []);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذر تحميل الرسائل');
    }
  }, []);

  useEffect(() => { void loadMessages(); }, [loadMessages]);

  const submitMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!subject.trim() || !body.trim()) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const form = new FormData();
      form.append('subject', subject.trim());
      form.append('body', body.trim());
      form.append('clientId', getContactClientId());
      if (attachment) form.append('attachment', attachment);
      await apiFetch('/api/contact/messages', { method: 'POST', body: form });
      setSubject(''); setBody(''); setAttachment(null);
      setNotice('تم إرسال رسالتك إلى الإدارة بنجاح.');
      await loadMessages();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذر إرسال الرسالة');
    } finally { setBusy(false); }
  };

  const sendReply = async (id: number) => {
    const reply = (replyDrafts[id] || '').trim();
    if (!reply) return;
    setBusy(true); setError('');
    try {
      await apiFetch(`/api/contact/messages/${id}/reply`, {
        method: 'POST', body: JSON.stringify({ reply }),
      });
      setReplyDrafts((old) => ({ ...old, [id]: '' }));
      setNotice('تم إرسال الرد.');
      await loadMessages();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذر إرسال الرد');
    } finally { setBusy(false); }
  };

  const updateStatus = async (id: number, status: string) => {
    setBusy(true); setError('');
    try {
      await apiFetch(`/api/contact/messages/${id}/status`, {
        method: 'PATCH', body: JSON.stringify({ status }),
      });
      await loadMessages();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذر تحديث الحالة');
    } finally { setBusy(false); }
  };

  return (
    <section dir="rtl" className="mx-auto w-full max-w-5xl space-y-6">
      <header className="rounded-xl bg-[#111114] p-5 text-white">
        <h2 className="text-xl font-bold">تواصل مع الإدارة</h2>
        <p className="mt-1 text-sm text-white/75">
          {role === 'manager' ? 'استقبل رسائل العمال وتابعها وأجب عنها من هنا.' : 'أرسل استفسارك أو ملاحظتك إلى إدارة الوكالة وتابع الرد.'}
        </p>
      </header>

      {role === 'employee' && (
        <form onSubmit={submitMessage} className="space-y-3 rounded-xl border border-[#E4BEB9] bg-white p-5">
          <h3 className="font-bold">رسالة جديدة</h3>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={160}
            placeholder="عنوان الرسالة" required className="w-full rounded-lg border border-gray-300 p-3" />
          <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={5000}
            placeholder="اكتب رسالتك هنا..." required rows={5}
            className="w-full rounded-lg border border-gray-300 p-3" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) => setAttachment(e.target.files?.[0] || null)} className="max-w-full text-sm" />
            <button disabled={busy || !subject.trim() || !body.trim()} className="rounded-lg bg-[#93000B] px-5 py-2.5 font-semibold text-white disabled:opacity-50">
              {busy ? 'جارٍ الإرسال...' : 'إرسال إلى الإدارة'}
            </button>
          </div>
          <p className="text-xs text-gray-500">يمكن إرفاق صورة أو ملف PDF، بحد أقصى 15 ميغابايت.</p>
        </form>
      )}

      {notice && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className="flex items-center justify-between">
        <h3 className="font-bold">سجل الرسائل</h3>
        <button onClick={() => void loadMessages()} className="rounded-lg border border-gray-300 px-3 py-2 text-sm">تحديث</button>
      </div>

      {messages.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center text-gray-500">لا توجد رسائل حتى الآن.</div>
      ) : messages.map((message) => (
        <article key={message.id} className="space-y-3 rounded-xl border border-[#E4BEB9] bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h4 className="font-bold">{message.subject}</h4>
              <p className="mt-1 text-xs text-gray-500">
                {message.sender_role === 'manager' ? 'الإدارة' : 'العامل'} · {new Date(message.created_at).toLocaleString('ar-DZ')}
              </p>
            </div>
            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold">{statusLabels[message.status] || message.status}</span>
          </div>
          <p className="whitespace-pre-wrap text-sm leading-7 text-gray-800">{message.body}</p>
          {message.attachment_path && <a className="inline-flex rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-[#93000B]" href={authorizedFileUrl(`/api/contact/messages/${message.id}/attachment?clientId=${encodeURIComponent(getContactClientId())}`)} target="_blank" rel="noreferrer">فتح المرفق</a>}
          {message.reply && (
            <div className="rounded-lg border-r-4 border-[#93000B] bg-gray-50 p-4">
              <p className="mb-1 text-xs font-bold text-[#93000B]">رد الإدارة</p>
              <p className="whitespace-pre-wrap text-sm leading-7">{message.reply}</p>
            </div>
          )}
          {role === 'manager' && (
            <div className="space-y-2 border-t pt-3">
              <label className="block text-xs font-semibold text-gray-600">حالة الرسالة</label>
              <select value={message.status} onChange={(e) => void updateStatus(message.id, e.target.value)}
                disabled={busy} className="rounded-lg border border-gray-300 p-2 text-sm">
                <option value="new">جديدة</option>
                <option value="in_progress">قيد المعالجة</option>
                <option value="replied">تم الرد</option>
              </select>
              <textarea rows={3} value={replyDrafts[message.id] || ''}
                onChange={(e) => setReplyDrafts((old) => ({ ...old, [message.id]: e.target.value }))}
                placeholder="اكتب رد الإدارة..." className="w-full rounded-lg border border-gray-300 p-3 text-sm" />
              <button disabled={busy || !(replyDrafts[message.id] || '').trim()}
                onClick={() => void sendReply(message.id)}
                className="rounded-lg bg-[#93000B] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">إرسال الرد</button>
            </div>
          )}
        </article>
      ))}
    </section>
  );
};

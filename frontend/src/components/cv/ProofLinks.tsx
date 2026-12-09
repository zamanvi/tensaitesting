'use client';
import { useLang } from '@/context/LanguageContext';
import api from '@/lib/api';
import { useQueryClient, useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import type { CvState } from '@/components/cv/cvTypes';

// Proof links: the person keeps certificates and letters in their own drive (Google Drive or
// similar), sets sharing to "Anyone with the link can view", and pastes the link here with a title.
// Tensai stores only the title and link. Staff open each link and check it before it is shown.
export default function ProofLinks({ proofs }: { proofs: NonNullable<CvState['proofs']> }) {
  const { lang } = useLang();
  const t = (en: string, ja: string, bn: string) => (lang === 'ja' ? ja : lang === 'bn' ? bn : en);
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [err, setErr] = useState('');

  const add = useMutation({
    mutationFn: () => api.post('/student/cv/proofs', { title, url }).then(r => r.data as CvState),
    onSuccess: (data) => { setErr(''); setTitle(''); setUrl(''); qc.setQueryData(['student-cv'], data); },
    onError: (e: unknown) => {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setErr(msg ?? t('Could not add the link. Check the title and link.', 'Could not add the link. Check the title and link.', 'লিংক যোগ করা যায়নি। শিরোনাম ও লিংক দেখুন।'));
    },
  });

  const [editId, setEditId] = useState<number | null>(null);
  const [eTitle, setETitle] = useState('');
  const [eUrl, setEUrl] = useState('');
  const edit = useMutation({
    mutationFn: (id: number) => api.patch(`/student/cv/proofs/${id}`, { title: eTitle, url: eUrl }).then(r => r.data as CvState),
    onSuccess: (data) => { setErr(''); setEditId(null); qc.setQueryData(['student-cv'], data); },
    onError: () => setErr(t('Could not save the link. Check the title and link.', 'リンクを保存できませんでした。', 'লিংক সেভ করা যায়নি। শিরোনাম ও লিংক দেখুন।')),
  });

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/student/cv/proofs/${id}`).then(r => r.data as CvState),
    onSuccess: (data) => qc.setQueryData(['student-cv'], data),
  });

  const input = 'w-full rounded-xl border border-slate-200 px-3 py-2 text-base min-h-[44px] focus:outline-none focus:border-slate-400';

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
      <div className="space-y-1">
        <h2 className="text-base font-bold text-slate-900">{t('Proof links', 'Proof links', 'প্রমাণপত্রের লিংক')}</h2>
        <p className="text-xs text-slate-500 leading-relaxed">
          {t(
            'Upload your certificate or letter to your Google Drive, set sharing to "Anyone with the link can view", then paste the link here with a title. Tensai checks each link before it is shown.',
            '証明書や書類をGoogle Driveにアップロードし、共有を「リンクを知っている全員が閲覧可」にして、タイトルと一緒にここへ貼り付けてください。Tensaiが確認してから表示されます。',
            'সার্টিফিকেট বা চিঠি Google Drive-এ আপলোড করুন, শেয়ার "Anyone with the link can view" করুন, তারপর শিরোনামসহ লিংকটি এখানে দিন। Tensai প্রতিটি লিংক যাচাই করে তারপর দেখাবে।'
          )}
        </p>
      </div>

      {proofs.length > 0 && (
        <ul className="space-y-2">
          {proofs.map(p => editId === p.id ? (
            <li key={p.id} className="rounded-xl border border-slate-300 px-3 py-3 text-sm space-y-2">
              <input className={input} value={eTitle} onChange={e => setETitle(e.target.value)} maxLength={160} />
              <input className={input} value={eUrl} onChange={e => setEUrl(e.target.value)} type="url" />
              <p className="text-[11px] text-slate-500">{t('If you change a link, staff must check it again.', 'リンクを変更すると、スタッフの再確認が必要です。', 'লিংক বদলালে স্টাফকে আবার যাচাই করতে হবে।')}</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => edit.mutate(p.id)} disabled={edit.isPending} className="rounded-lg bg-slate-900 px-3 py-1.5 min-h-[40px] text-xs font-bold text-white disabled:opacity-50">{t('Save', '保存', 'সেভ')}</button>
                <button type="button" onClick={() => setEditId(null)} className="rounded-lg border border-slate-200 px-3 py-1.5 min-h-[40px] text-xs font-bold text-slate-700">{t('Cancel', 'キャンセル', 'বাতিল')}</button>
              </div>
            </li>
          ) : (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-slate-900 truncate">{p.title}</p>
                <a href={p.url} target="_blank" rel="noopener noreferrer" className="text-xs text-sky-700 underline break-all">{p.url}</a>
              </div>
              <div className="flex items-center gap-2">
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${p.checked_at ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                  {p.checked_at ? t('Checked', '確認済み', 'যাচাইকৃত') : t('Not checked yet', '未確認', 'এখনো যাচাই হয়নি')}
                </span>
                <button type="button" onClick={() => { setEditId(p.id); setETitle(p.title); setEUrl(p.url); }}
                  className="min-h-[40px] px-2 text-sm text-sky-700 hover:underline">
                  {t('Edit', '編集', 'সম্পাদনা')}
                </button>
                <button type="button" onClick={() => remove.mutate(p.id)} disabled={remove.isPending}
                  className="min-h-[40px] px-2 text-sm text-rose-700 hover:underline disabled:opacity-50">
                  {t('Remove', '削除', 'মুছুন')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={e => { e.preventDefault(); add.mutate(); }} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
        <label className="sr-only" htmlFor="proof-title">{t('Title', 'タイトル', 'শিরোনাম')}</label>
        <input id="proof-title" className={input} value={title} onChange={e => setTitle(e.target.value)} maxLength={160} required
          placeholder={t('Title, e.g. JLPT N4 certificate', 'Title, e.g. JLPT N4 certificate', 'শিরোনাম, যেমন JLPT N4 সার্টিফিকেট')} />
        <label className="sr-only" htmlFor="proof-url">{t('Link', 'リンク', 'লিংক')}</label>
        <input id="proof-url" className={input} value={url} onChange={e => setUrl(e.target.value)} type="url" required
          placeholder="https://drive.google.com/..." />
        <button type="submit" disabled={add.isPending}
          className="rounded-xl bg-slate-900 px-4 py-2 min-h-[44px] text-sm font-bold text-white disabled:opacity-50">
          {t('Add link', 'Add link', 'লিংক যোগ করুন')}
        </button>
      </form>
      {err && <p role="alert" className="text-xs text-rose-700">{err}</p>}
    </section>
  );
}

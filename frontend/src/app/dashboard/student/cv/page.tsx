'use client';
import StudentLayout from '@/components/shared/StudentLayout';
import { useLang } from '@/context/LanguageContext';
import { useAuthStore } from '@/store/authStore';
import api from '@/lib/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState, type ChangeEvent } from 'react';
import { pickLang, type CvLang, type CvQuestion, type CvState } from '@/components/cv/cvTypes';
import ProofLinks from '@/components/cv/ProofLinks';
import PhotoUpload from '@/components/cv/PhotoUpload';

// My CV: one form, grouped into sections. The person fills it in themselves;
// staff control only visibility (hold, share link) and approval. Each field is
// saved as it is left. "Send for review" hands the CV to the team.

export default function StudentCVPage() {
  const { lang } = useLang();
  const { user } = useAuthStore();
  const l = (lang === 'ja' || lang === 'bn' ? lang : 'en') as CvLang;
  const t = (en: string, ja: string, bn: string) => (l === 'ja' ? ja : l === 'bn' ? bn : en);

  const isStudent = user?.gateway_type === 'student';
  const qc = useQueryClient();

  const { data: cv, isLoading, isError } = useQuery<CvState>({
    queryKey: ['student-cv'],
    queryFn: () => api.get('/student/cv').then(r => r.data),
    enabled: !!isStudent,
  });

  const questions: CvQuestion[] = cv?.interview?.all ?? [];

  // Local draft text per field, so typing is not interrupted by saves.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [visErr, setVisErr] = useState('');

  const valueOf = (q: CvQuestion) => (q.key in drafts ? drafts[q.key] : (q.value ?? ''));

  const save = useMutation({
    mutationFn: (v: { field_key: string; value: string }) => api.post('/student/cv/answer', v).then(r => r.data as CvState),
    onSuccess: (data) => { setSaveError(''); qc.setQueryData(['student-cv'], data); },
    onError: (e: unknown) => {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setSaveError(msg ?? t('Could not save. Please try again.', '保存できませんでした。', 'সেভ করা যায়নি। আবার চেষ্টা করুন।'));
    },
  });

  const submit = useMutation({
    mutationFn: () => api.post('/student/cv/submit', { consent: true }).then(r => r.data as CvState),
    onSuccess: (data) => { setSubmitError(''); qc.setQueryData(['student-cv'], data); },
    onError: (e: unknown) => {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setSubmitError(msg ?? t('Could not send. Please try again.', '送信できませんでした。', 'পাঠানো যায়নি। আবার চেষ্টা করুন।'));
    },
  });

  const setVisibility = useMutation({
    mutationFn: (on: boolean) => api.post('/student/cv/visibility', { public: on }).then(r => r.data as CvState),
    onSuccess: (data) => { setVisErr(''); qc.setQueryData(['student-cv'], data); },
    onError: (e: unknown) => {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setVisErr(msg ?? t('Could not change this. Please try again.', '変更できませんでした。', 'পরিবর্তন করা যায়নি। আবার চেষ্টা করুন।'));
    },
  });

  // Group questions by their section, keeping the order they arrive in.
  const sections = useMemo(() => {
    const map = new Map<string, CvQuestion[]>();
    for (const q of questions) {
      const name = q.group || t('Other', 'その他', 'অন্যান্য');
      map.set(name, [...(map.get(name) ?? []), q]);
    }
    return [...map.entries()];
  }, [questions, l]);

  const requiredMissing = (cv?.missing ?? []).length;
  const stage = cv?.stage ?? null;
  const sent = stage === 'sent';
  const inReview = stage === 'review';
  const onHold = !!cv?.paused;
  const holdText = cv?.hold_notice ? (l === 'bn' ? cv.hold_notice.bn : cv.hold_notice.en) : '';

  if (!isStudent) {
    return (
      <StudentLayout title={t('My CV', '私の履歴書', 'আমার সিভি')}>
        <p className="text-sm text-slate-600">{t('My CV is for student accounts.', '履歴書は学生アカウント用です。', 'আমার সিভি শুধু শিক্ষার্থী অ্যাকাউন্টের জন্য।')}</p>
      </StudentLayout>
    );
  }

  return (
    <StudentLayout title={t('My CV', '私の履歴書', 'আমার সিভি')}>
      <div className="max-w-3xl mx-auto space-y-6">
        {cv?.enabled && <PhotoUpload />}
        {cv?.enabled && <ProofLinks proofs={cv.proofs ?? []} />}

        {onHold && (
          <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            {holdText || t('Your profile is on hold. Please contact the Tensai admin team.', 'プロフィールは保留中です。Tensaiの管理チームにご連絡ください。', 'আপনার প্রোফাইল হোল্ডে আছে। অনুগ্রহ করে অ্যাডমিনের সঙ্গে যোগাযোগ করুন।')}
          </div>
        )}

        {cv?.guidance && (cv.guidance.country_formats || cv.guidance.document_checklist) && (
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">{t('Guidance from Tensai', 'Tensaiからのご案内', 'Tensai-এর নির্দেশনা')}</h3>
            {cv.guidance.country_formats && (
              <div>
                <p className="text-xs font-medium text-slate-500">{t('Country formats', '国別の形式', 'দেশভিত্তিক ফরম্যাট')}</p>
                <p className="text-sm text-slate-700 whitespace-pre-line">{cv.guidance.country_formats}</p>
              </div>
            )}
            {cv.guidance.document_checklist && (
              <div>
                <p className="text-xs font-medium text-slate-500">{t('Documents to prepare', '準備する書類', 'প্রস্তুত রাখার কাগজপত্র')}</p>
                <p className="text-sm text-slate-700 whitespace-pre-line">{cv.guidance.document_checklist}</p>
              </div>
            )}
          </section>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              {sent
                ? t('Checked by our team', 'チームが確認済み', 'আমাদের টিম যাচাই করেছে')
                : inReview
                  ? t('Waiting for our team to check', 'チームの確認待ち', 'আমাদের টিমের যাচাইয়ের অপেক্ষায়')
                  : t('Draft: being built', '下書き：作成中', 'খসড়া: তৈরি হচ্ছে')}
            </p>
            <p className="text-xs text-slate-500">
              {t('Your contact details stay private. Staff check the CV before it is shown anywhere.',
                 '連絡先は非公開です。スタッフが確認してから公開されます。',
                 'আপনার যোগাযোগের তথ্য গোপন থাকবে। স্টাফ যাচাই করার পর কোথাও দেখানো হবে।')}
            </p>
          </div>
        </div>

        {isLoading && <p className="text-sm text-slate-500">{t('Loading…', '読み込み中…', 'লোড হচ্ছে…')}</p>}
        {isError && <p className="text-sm text-rose-700">{t('Could not load My CV.', '履歴書を読み込めませんでした。', 'আমার সিভি লোড করা যায়নি।')}</p>}
        {saveError && <p className="text-sm text-rose-700">{saveError}</p>}

        {sections.map(([name, qs]) => (
          <section key={name} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">{pickLang(name, l)}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {qs.map(q => {
                const label = pickLang(q.label, l) + (q.required ? ' *' : '');
                const id = `cv-${q.key}`;
                const common = {
                  id,
                  value: valueOf(q),
                  onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
                    setDrafts(d => ({ ...d, [q.key]: e.target.value })),
                  onBlur: () => {
                    const v = valueOf(q).trim();
                    if (v === (q.value ?? '').trim()) return;
                    save.mutate({ field_key: q.key, value: v });
                  },
                  disabled: onHold,
                  className: 'mt-1 w-full min-h-[44px] rounded-md border border-slate-300 px-3 text-sm disabled:bg-slate-100',
                };
                const wide = q.type === 'textarea' ? 'sm:col-span-2' : '';
                return (
                  <div key={q.key} className={wide}>
                    <label htmlFor={id} className="text-sm font-medium text-slate-800">{label}</label>
                    {q.hint && <p className="text-xs text-slate-500">{pickLang(q.hint, l)}</p>}
                    {q.type === 'select' ? (
                      <select {...common}>
                        <option value="">{t('Choose', '選択', 'বাছুন')}</option>
                        {q.options.map(o => <option key={o} value={o}>{pickLang(o, l)}</option>)}
                      </select>
                    ) : q.type === 'textarea' ? (
                      <textarea {...common} rows={3} placeholder={q.placeholder ?? ''} />
                    ) : (
                      <input {...common} type={q.type === 'tel' ? 'tel' : q.type} placeholder={q.placeholder ?? ''} />
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}

        {cv?.preview && (
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-base font-semibold text-slate-900">{t('How your CV looks', 'プレビュー', 'সিভির প্রিভিউ')}</h2>
            <p className="text-lg font-semibold">{cv.preview.name ?? '—'}</p>
            {cv.preview.headline && <p className="text-sm text-slate-700">{cv.preview.headline}</p>}
            {cv.preview.summary && <p className="text-sm text-slate-700 whitespace-pre-line">{cv.preview.summary}</p>}
          </section>
        )}

        {cv?.visibility?.approved && !onHold && (
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={cv.visibility.public}
                disabled={setVisibility.isPending}
                onChange={e => setVisibility.mutate(e.target.checked)}
                className="mt-1 min-h-[20px] min-w-[20px]"
              />
              <span>{t('Public: show my CV on the Skilled Worker Mobility page (name shortened, no phone or e-mail). Untick to make it Private.',
                       'Public：Skilled Worker Mobilityページに履歴書を表示（名前は短縮、電話・メールは非表示）。外すとPrivateになります。',
                       'Public: Skilled Worker Mobility পেজে আমার সিভি দেখান (নাম সংক্ষিপ্ত, ফোন বা ইমেইল নয়)। বন্ধ করলে Private হবে।')}</span>
            </label>
            {visErr && <p className="text-sm text-rose-700">{visErr}</p>}
          </section>
        )}

        {stage === 'filling' && cv?.enabled && (
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            {requiredMissing > 0 && (
              <p className="text-sm text-amber-800">
                {t(`Please fill ${requiredMissing} required field(s) before sending.`, `送信前に ${requiredMissing} 件の必須項目を入力してください。`, `পাঠানোর আগে ${requiredMissing}টি বাধ্যতামূলক ঘর পূরণ করুন।`)}
              </p>
            )}
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-1" />
              <span>{t('I agree that Tensai may check this CV before it is shared.', 'Tensaiがこの履歴書を共有前に確認することに同意します。', 'Tensai শেয়ার করার আগে এই সিভি যাচাই করতে পারবে, এতে আমি রাজি।')}</span>
            </label>
            {submitError && <p className="text-sm text-rose-700">{submitError}</p>}
            <button
              type="button"
              onClick={() => submit.mutate()}
              disabled={!consent || requiredMissing > 0 || submit.isPending || onHold}
              className="min-h-[44px] px-5 rounded-md bg-emerald-700 text-white text-sm font-semibold disabled:opacity-50"
            >
              {submit.isPending ? t('Sending…', '送信中…', 'পাঠানো হচ্ছে…') : t('Send for review', 'レビューに送信', 'যাচাইয়ের জন্য পাঠান')}
            </button>
          </section>
        )}
      </div>
    </StudentLayout>
  );
}

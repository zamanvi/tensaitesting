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
import DestinationPicker from '@/components/cv/DestinationPicker';
import ImproveBox from '@/components/cv/ImproveBox';
import { User, Briefcase, GraduationCap, Clock, CheckCircle2, Circle } from 'lucide-react';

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
  const [confirmPublic, setConfirmPublic] = useState(false);
  const [saveNote, setSaveNote] = useState<{ kind: 'ok' | 'warn'; text: string } | null>(null);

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
  const holdText = cv?.hold_notice
    ? (l === 'bn' ? cv.hold_notice.bn : l === 'ja' ? (cv.hold_notice.ja || cv.hold_notice.en) : cv.hold_notice.en)
    : '';

  // Small icon and one-line purpose for each section, matched by words in its name.
  const sectionMeta = (name: string) => {
    const n = name.toLowerCase();
    if (n.includes('about')) return { Icon: User, hint: t('Basic details employers see first.', '雇用主が最初に見る基本情報です。', 'নিয়োগকর্তা প্রথমে যা দেখেন।') };
    if (n.includes('work')) return { Icon: Briefcase, hint: t('Your trade, experience and skills.', '職種・経験・スキル。', 'আপনার কাজ, অভিজ্ঞতা ও দক্ষতা।') };
    if (n.includes('education')) return { Icon: GraduationCap, hint: t('Studies, training and licences.', '学歴・研修・資格。', 'পড়াশোনা, প্রশিক্ষণ ও লাইসেন্স।') };
    if (n.includes('availab')) return { Icon: Clock, hint: t('When you can start.', '開始可能時期。', 'কবে থেকে শুরু করতে পারবেন।') };
    return { Icon: User, hint: '' };
  };

  // Browser autofill hints for the few boxes that match a standard field.
  const AUTOFILL: Record<string, string> = { date_of_birth: 'bday', full_name: 'name', phone: 'tel', email: 'email' };

  // One-click suggestions under a few free-text boxes. Clicking adds the item to what is typed.
  const quickPills: Record<string, string[]> = {
    languages: ['Bangla', 'English', 'Japanese JLPT N5', 'Japanese JLPT N4', 'Japanese JLPT N3', 'JFT-Basic A2'],
    skills: ['Welding', 'CNC operation', 'Forklift', 'Caregiving', 'Electrical wiring', 'Driving', 'Cooking'],
  };
  const addPill = (key: string, value: string) => {
    const current = (key in drafts ? drafts[key] : (questions.find(q => q.key === key)?.value ?? '')).trim();
    if (current.toLowerCase().split(/[,\n]+/).map(x => x.trim()).includes(value.toLowerCase())) return;
    const next = current ? `${current}, ${value}` : value;
    setDrafts(d => ({ ...d, [key]: next }));
    save.mutate({ field_key: key, value: next });
  };

  // "Save CV": saves every box that was changed and not yet saved (boxes also save when left),
  // then says plainly what happened: saved, or which required boxes are still empty.
  const saveAll = async () => {
    setSaveNote(null);
    for (const q of questions) {
      if (!(q.key in drafts)) continue;
      const v = drafts[q.key].trim();
      if (v === (q.value ?? '').trim()) continue;
      try { await save.mutateAsync({ field_key: q.key, value: v }); } catch { return; }
    }
    const latest = qc.getQueryData<CvState>(['student-cv']);
    const missingKeys = latest?.missing ?? [];
    if (missingKeys.length > 0) {
      const names = missingKeys.map(k => {
        const q = questions.find(x => x.key === k);
        return q ? pickLang(q.label, l) : k;
      });
      setSaveNote({
        kind: 'warn',
        text: t(`Saved. ${missingKeys.length} required box(es) still empty: ${names.join(', ')}.`,
                `保存しました。必須項目があと ${missingKeys.length} 件空です：${names.join('、')}。`,
                `সেভ হয়েছে। এখনো ${missingKeys.length}টি বাধ্যতামূলক ঘর ফাঁকা: ${names.join(', ')}।`),
      });
      const el = document.getElementById(`cv-${missingKeys[0]}`);
      if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); (el as HTMLElement).focus({ preventScroll: true }); }
    } else {
      setSaveNote({ kind: 'ok', text: t('Saved. Your CV is up to date.', '保存しました。', 'সেভ হয়েছে। আপনার CV হালনাগাদ আছে।') });
      setTimeout(() => setSaveNote(null), 4000);
    }
  };

  // Readiness tips: plain rules on what the person has typed so far. Nothing is sent anywhere
  // and nothing is added to the CV; the tips only say what would make it stronger.
  const answer = (k: string) => {
    const q = questions.find(x => x.key === k);
    return q ? valueOf(q).trim() : '';
  };
  const destNames = () => answer('cv_destinations').split(',').map(c => c.trim()).filter(Boolean)
    .map(c => { const d = (cv?.destinations ?? []).find(x => x.code === c); return d ? (d.name[l] || d.name.en) : c; }).join(', ');
  const readinessTips: string[] = [];
  if (answer('cv_destinations').split(',').includes('japan') && !/jlpt|jft|nat-?test/i.test(answer('languages'))) {
    readinessTips.push(t('For work in Japan, write your Japanese level (for example JLPT N4 or JFT-Basic A2) in Languages.', '日本での就労には、言語欄に日本語レベル（例：JLPT N4、JFT-Basic A2）を書きましょう。', 'জাপানে কাজের জন্য ভাষার ঘরে জাপানি ভাষার লেভেল (যেমন JLPT N4 বা JFT-Basic A2) লিখুন।'));
  }
  if (answer('desired_job') && answer('experience') && answer('work_summary').length < 30) {
    readinessTips.push(t('Add each job you did, with the years and the place, in “What work have you done?”.', '「どんな仕事をしましたか」に、年数と場所を添えて各仕事を書きましょう。', '“কী কী কাজ করেছেন” ঘরে প্রতিটি কাজ, বছর ও জায়গাসহ লিখুন।'));
  }
  if ((answer('training') || answer('licence_type')) && (cv?.proofs ?? []).length === 0) {
    readinessTips.push(t('Add a proof link for your certificate so staff can check it and show a tick.', '証明書の確認用リンクを追加すると、スタッフが確認してチェックマークが付きます。', 'সার্টিফিকেটের প্রমাণ লিংক দিন, তাহলে স্টাফ যাচাই করে টিক দেখাতে পারবে।'));
  }
  if (!answer('skills')) {
    readinessTips.push(t('List your main skills, tools and machines. Employers search by them.', '主なスキル・道具・機械を書きましょう。雇用主はそれで検索します。', 'প্রধান দক্ষতা, যন্ত্রপাতি ও মেশিন লিখুন। নিয়োগকর্তারা এগুলো দিয়েই খোঁজেন।'));
  }

  const progress = Math.max(0, Math.min(100, cv?.application?.progress ?? 0));

  if (!isStudent) {
    return (
      <StudentLayout title={t('My CV', '私の履歴書', 'আমার সিভি')}>
        <p className="text-sm text-slate-600">{t('My CV is for student accounts.', '履歴書は学生アカウント用です。', 'আমার সিভি শুধু শিক্ষার্থী অ্যাকাউন্টের জন্য।')}</p>
      </StudentLayout>
    );
  }

  return (
    <StudentLayout title={t('My CV', '私の履歴書', 'আমার সিভি')}>
      <div className="max-w-6xl mx-auto grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] items-start">
      <div className="min-w-0 space-y-6">
        {/* Phones show the side column at the very end, so progress is repeated here, small. */}
        {cv?.enabled && (
          <div className="lg:hidden rounded-xl border border-slate-200 bg-white p-3 space-y-1.5">
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-semibold text-slate-900">{t('CV progress', '作成状況', 'CV কতটা পূর্ণ')}</span>
              <span className="font-bold text-slate-900">{progress}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full bg-emerald-600" style={{ width: `${progress}%` }} /></div>
            <button type="button" onClick={() => document.getElementById('cv-preview')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="min-h-[40px] text-xs font-bold text-[#0f4c81] underline">{t('See how my CV looks', 'プレビューを見る', 'আমার CV কেমন দেখাচ্ছে দেখুন')}</button>
            {requiredMissing > 0 && <p className="text-[11px] text-amber-800">{t(`${requiredMissing} required field(s) left.`, `必須項目があと ${requiredMissing} 件です。`, `আরও ${requiredMissing}টি বাধ্যতামূলক ঘর বাকি।`)}</p>}
          </div>
        )}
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
            {(() => { const m = sectionMeta(pickLang(name, 'en')); return (
              <div className="flex items-start gap-3">
                <span className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0"><m.Icon size={18} /></span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-semibold text-slate-900">{pickLang(name, l)}</h2>
                  {m.hint && <p className="text-[13px] text-slate-600">{m.hint}</p>}
                </div>
                {(() => {
                  const left = qs.filter(q => (cv?.missing ?? []).includes(q.key)).length;
                  return left > 0
                    ? <span className="shrink-0 whitespace-nowrap rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900">{t(`${left} left`, `あと${left}件`, `${left}টি বাকি`)}</span>
                    : <span className="shrink-0 whitespace-nowrap rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">✓ {t('Done', '完了', 'সম্পূর্ণ')}</span>;
                })()}
              </div>
            ); })()}
            <div className="grid gap-4 sm:grid-cols-2">
              {qs.map(q => {
                const label = pickLang(q.label, l) + (q.required ? ' *' : '');
                const id = `cv-${q.key}`;
                const common = {
                  id,
                  value: valueOf(q),
                  onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
                    const v = e.target.value;
                    setDrafts(d => ({ ...d, [q.key]: v }));
                    // A choice from a list is final, so it saves at once instead of waiting for the box to be left.
                    if (q.type === 'select' && v.trim() !== (q.value ?? '').trim()) save.mutate({ field_key: q.key, value: v.trim() });
                  },
                  onBlur: () => {
                    const v = valueOf(q).trim();
                    if (v === (q.value ?? '').trim()) return;
                    save.mutate({ field_key: q.key, value: v });
                  },
                  disabled: onHold,
                  className: 'mt-1 w-full min-h-[44px] rounded-md border border-slate-300 px-3 text-base disabled:bg-slate-100',
                };
                const wide = q.type === 'textarea' || q.key === 'cv_destinations' ? 'sm:col-span-2' : '';
                return (
                  <div key={q.key} className={wide}>
                    <label htmlFor={id} className="text-sm font-medium text-slate-800">{label}</label>
                    {q.hint && <p className="text-[13px] text-slate-600">{pickLang(q.hint, l)}</p>}
                    {q.key === 'cv_destinations' ? (
                      <DestinationPicker destinations={cv?.destinations ?? []} value={valueOf(q)} lang={l} disabled={onHold}
                        onChange={v => { setDrafts(d => ({ ...d, [q.key]: v })); save.mutate({ field_key: q.key, value: v }); }} />
                    ) : q.type === 'select' ? (
                      <select {...common}>
                        <option value="">{t('Choose', '選択', 'বাছুন')}</option>
                        {q.options.map(o => <option key={o} value={o}>{pickLang(o, l)}</option>)}
                      </select>
                    ) : q.type === 'textarea' ? (
                      <textarea {...common} rows={3} placeholder={q.placeholder ?? ''} />
                    ) : (
                      <input {...common} type={q.type === 'tel' ? 'tel' : q.type} placeholder={q.placeholder ?? ''}
                        autoComplete={AUTOFILL[q.key] ?? 'off'} inputMode={q.type === 'tel' ? 'tel' : undefined} />
                    )}
                    {cv?.assistant?.improve_available && ['work_summary', 'skills', 'training'].includes(q.key) && (
                      <ImproveBox fieldKey={q.key} text={valueOf(q)} disabled={onHold}
                        onApply={v => { setDrafts(d => ({ ...d, [q.key]: v })); save.mutate({ field_key: q.key, value: v }); }} />
                    )}
                    {quickPills[q.key] && !onHold && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {quickPills[q.key].map(pill => (
                          <button key={pill} type="button" onClick={() => addPill(q.key, pill)}
                            className="min-h-[40px] px-3.5 py-2 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 text-sm text-slate-700">
                            + {pill}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}

        {cv?.enabled && (
          <div className="space-y-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('Make your CV stronger (optional)', 'もっと強い履歴書に（任意）', 'আপনার CV আরও শক্ত করুন (ঐচ্ছিক)')}</p>
            <PhotoUpload />
            <ProofLinks proofs={cv.proofs ?? []} />
          </div>
        )}

        {cv?.preview && (
          <section id="cv-preview" className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-base font-semibold text-slate-900">{t('How your CV looks', 'プレビュー', 'সিভির প্রিভিউ')}</h2>
            <p className="text-lg font-semibold">{cv.preview.name ?? '—'}</p>
            {cv.preview.headline && <p className="text-sm text-slate-700">{cv.preview.headline}</p>}
            {cv.preview.summary && <p className="text-sm text-slate-700 whitespace-pre-line">{cv.preview.summary}</p>}
          </section>
        )}

        {cv?.visibility?.approved && !onHold && (
          <section className={`rounded-xl border p-5 space-y-3 ${cv.visibility.public ? 'border-emerald-300 bg-emerald-50' : 'border-slate-300 bg-white'}`}>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {cv.visibility.public ? t('Your CV is public', '履歴書は公開中です', 'আপনার CV পাবলিক আছে') : t('Your CV is private', '履歴書は非公開です', 'আপনার CV প্রাইভেট আছে')}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {t('Public shows your photo, shortened name, trade, country, languages, skills, experience and checked items. Phone, e-mail and address are never shown. When an employer picks you, Tensai contacts you and checks your original documents at our Dhaka or Pabna office.',
                   '公開すると、写真・短縮した名前・職種・国・言語・スキル・経験・確認済み項目が表示されます。電話・メール・住所は表示されません。雇用主が選んだ場合、Tensaiが連絡し、ダッカまたはパブナの事務所で原本を確認します。',
                   'পাবলিক করলে আপনার ছবি, সংক্ষিপ্ত নাম, কাজ, দেশ, ভাষা, দক্ষতা, অভিজ্ঞতা ও যাচাইকৃত তথ্য দেখা যাবে। ফোন, ইমেইল ও ঠিকানা কখনো দেখানো হবে না। নিয়োগকর্তা আপনাকে বেছে নিলে Tensai যোগাযোগ করবে এবং ঢাকা বা পাবনা অফিসে আপনার মূল কাগজ যাচাই করবে।')}
              </p>
            </div>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={cv.visibility.public || confirmPublic}
                disabled={setVisibility.isPending}
                onChange={e => { if (e.target.checked) setConfirmPublic(true); else { setConfirmPublic(false); setVisibility.mutate(false); } }}
                className="mt-1 min-h-[20px] min-w-[20px]"
              />
              <span>{t('Public: show my CV on the Skilled Worker Mobility page (name shortened, no phone or e-mail). Untick to make it Private.',
                       'Public：Skilled Worker Mobilityページに履歴書を表示（名前は短縮、電話・メールは非表示）。外すとPrivateになります。',
                       'Public: Skilled Worker Mobility পেজে আমার সিভি দেখান (নাম সংক্ষিপ্ত, ফোন বা ইমেইল নয়)। বন্ধ করলে Private হবে।')}</span>
            </label>
            {confirmPublic && !cv.visibility.public && (
              <div role="alertdialog" aria-label={t('Confirm making your CV public', '公開の確認', 'পাবলিক করার নিশ্চিতকরণ')}
                className="rounded-lg border border-amber-300 bg-amber-50 p-3 space-y-2">
                <p className="text-sm text-amber-900">
                  {t('Your CV will appear on the public Skilled Worker Mobility page, so employers can see it. Check that your answers are correct first.',
                     '履歴書がSkilled Worker Mobilityの公開ページに表示され、雇用主が見られるようになります。先に回答が正しいか確認してください。',
                     'আপনার CV পাবলিক Skilled Worker Mobility পেজে আসবে এবং নিয়োগকর্তারা দেখতে পাবেন। আগে উত্তরগুলো ঠিক আছে কি না দেখে নিন।')}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={setVisibility.isPending}
                    onClick={() => { setVisibility.mutate(true); setConfirmPublic(false); }}
                    className="min-h-[44px] px-4 rounded-md bg-emerald-700 text-white text-sm font-semibold disabled:opacity-50">
                    {t('Make my CV public', '公開する', 'আমার CV পাবলিক করুন')}
                  </button>
                  <button type="button" onClick={() => setConfirmPublic(false)}
                    className="min-h-[44px] px-4 rounded-md border border-slate-300 bg-white text-slate-800 text-sm font-semibold">
                    {t('Keep private', '非公開のまま', 'প্রাইভেট থাকুক')}
                  </button>
                </div>
              </div>
            )}
            {visErr && <p className="text-sm text-rose-700">{visErr}</p>}
          </section>
        )}

        {cv?.enabled && !onHold && (
          <div className="sticky bottom-3 z-10 rounded-xl border border-slate-200 bg-white/95 backdrop-blur p-3 flex flex-wrap items-center justify-between gap-3 shadow-md">
            <p aria-live="polite" className={`text-xs ${saveNote?.kind === 'warn' ? 'text-amber-800 font-semibold' : 'text-slate-600'}`}>{saveNote
              ? saveNote.text
              : t('Your answers also save when you leave a box.', '入力欄を離れると自動保存されます。', 'ঘর ছাড়লেও উত্তর নিজে থেকে সেভ হয়।')}</p>
            <button type="button" onClick={saveAll} disabled={save.isPending}
              className="min-h-[44px] px-6 rounded-md bg-slate-900 text-white text-sm font-semibold disabled:opacity-50">
              {save.isPending ? t('Saving…', '保存中…', 'সেভ হচ্ছে…') : t('Save CV', '履歴書を保存', 'CV সেভ করুন')}
            </button>
          </div>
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

      <aside className="lg:sticky lg:top-6 space-y-4">
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-semibold text-slate-900">{t('CV progress', '作成状況', 'CV কতটা পূর্ণ')}</h2>
            <span className="text-sm font-bold text-slate-900">{progress}%</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full bg-emerald-600 transition-all" style={{ width: `${progress}%` }} /></div>
          {requiredMissing > 0 ? (
            <p className="text-xs text-amber-800">{t(`${requiredMissing} required field(s) left.`, `必須項目があと ${requiredMissing} 件です。`, `আরও ${requiredMissing}টি বাধ্যতামূলক ঘর বাকি।`)}</p>
          ) : (
            <p className="text-xs text-emerald-800 flex items-center gap-1"><CheckCircle2 size={14} /> {t('All required fields are filled.', '必須項目はすべて入力済みです。', 'সব বাধ্যতামূলক ঘর পূরণ হয়েছে।')}</p>
          )}
          <p className="text-xs text-slate-500 flex items-center gap-1">
            {save.isPending ? t('Saving…', '保存中…', 'সেভ হচ্ছে…') : <><Circle size={8} className="fill-emerald-500 text-emerald-500" /> {t('Saved automatically when you leave a box.', '入力欄を離れると自動保存されます。', 'ঘর ছাড়লেই নিজে থেকে সেভ হয়।')}</>}
          </p>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">{t('Live preview', 'プレビュー', 'লাইভ প্রিভিউ')}</h2>
          <div className="flex items-start gap-3">
            <div className="w-14 h-[70px] rounded-lg bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center text-[10px] text-slate-400">
              {user?.avatar_url ? <img src={user.avatar_url} alt="" className="w-full h-full object-cover" /> : t('No photo', '写真なし', 'ছবি নেই')}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate">{cv?.preview?.name ?? '—'}</p>
              <p className="text-xs font-semibold text-[#0f4c81]">{answer('desired_job') || cv?.preview?.headline || t('Your job title', '職種', 'আপনার পদ')}</p>
              <p className="text-[11px] text-slate-500">{[destNames(), answer('experience')].filter(Boolean).join(' • ') || t('Country • experience', '国 • 経験', 'দেশ • অভিজ্ঞতা')}</p>
            </div>
          </div>
          {answer('skills') && (
            <div className="flex flex-wrap gap-1">
              {answer('skills').split(/[,\n]+/).map(x => x.trim()).filter(Boolean).slice(0, 5).map(x => (
                <span key={x} className="px-2 py-0.5 rounded-md bg-slate-100 text-[11px] text-slate-700">{x}</span>
              ))}
            </div>
          )}
          <p className="text-[11px] text-slate-400">{t('This is how your CV starts. The full CV opens after staff check it.', 'これは履歴書の冒頭部分です。全文はスタッフの確認後に表示されます。', 'আপনার CV-র শুরুর অংশ এমন দেখাবে। পূর্ণ CV স্টাফ যাচাইয়ের পর খুলবে।')}</p>
        </section>

        {readinessTips.length > 0 && (
          <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 space-y-2">
            <h2 className="text-sm font-semibold text-amber-900">{t('To make it stronger', 'さらに良くするには', 'আরও ভালো করতে')}</h2>
            <ul className="text-xs text-amber-900 space-y-1.5 list-disc pl-4">
              {readinessTips.map(x => <li key={x}>{x}</li>)}
            </ul>
          </section>
        )}

        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
          <h2 className="text-sm font-semibold text-slate-900">{t('Tips for a strong CV', '良い履歴書のコツ', 'ভালো CV-র টিপস')}</h2>
          <ul className="text-xs text-slate-600 space-y-1.5 list-disc pl-4">
            <li>{t('Write the language level (for example JLPT N4) and how many years you worked.', '言語レベル（例：JLPT N4）と勤務年数を書きましょう。', 'ভাষার লেভেল (যেমন JLPT N4) ও কত বছর কাজ করেছেন তা লিখুন।')}</li>
            <li>{t('Add a proof link for each certificate. Checked items are shown with a tick.', '証明書ごとに確認用リンクを追加しましょう。確認済みはチェックマーク付きで表示されます。', 'প্রতিটি সার্টিফিকেটের জন্য প্রমাণের লিংক দিন। যাচাই হলে টিক চিহ্ন দেখাবে।')}</li>
            <li>{t('If you edit a checked answer, it goes back to unchecked until staff check it again.', '確認済みの回答を編集すると、スタッフが再確認するまで未確認に戻ります。', 'যাচাই হওয়া উত্তর বদলালে আবার যাচাই না হওয়া পর্যন্ত তা অযাচাইকৃত থাকবে।')}</li>
          </ul>
        </section>
      </aside>
      </div>
    </StudentLayout>
  );
}

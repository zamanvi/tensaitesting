'use client';
import { useLang } from '@/context/LanguageContext';
import api from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import { useRef, useState } from 'react';

// One photo for both the account avatar and the CV. It is uploaded to the server once and
// resized there. The photo is hidden on the US-format print/PDF, not removed from the account.
export default function PhotoUpload() {
  const { lang } = useLang();
  const t = (en: string, ja: string, bn: string) => (lang === 'ja' ? ja : lang === 'bn' ? bn : en);
  const { user, fetchMe } = useAuthStore();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { setErr(t('Photo must be under 2 MB.', '写真は2MB以下にしてください。', 'ছবি ২ MB-এর কম হতে হবে।')); return; }
    setBusy(true); setErr('');
    try {
      const fd = new FormData();
      fd.append('avatar', file);
      await api.post('/student/account/avatar', fd, { headers: { 'Content-Type': undefined } });
      await fetchMe();
    } catch {
      setErr(t('Could not upload the photo. Use a JPG or PNG.', 'アップロードできませんでした。JPGまたはPNGを使用してください。', 'ছবি আপলোড হয়নি। JPG বা PNG ব্যবহার করুন।'));
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = '';
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-wrap items-center gap-4">
      <div className="w-20 h-24 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center text-[11px] text-slate-400 text-center">
        {user?.avatar_url ? <img src={user.avatar_url} alt="" className="w-full h-full object-cover" /> : t('No photo', '写真なし', 'ছবি নেই')}
      </div>
      <div className="space-y-1 min-w-[12rem] flex-1 basis-[12rem]">
        <h2 className="text-base font-bold text-slate-900">{t('CV photo', 'CV写真', 'CV-এর ছবি')}</h2>
        <p className="text-xs text-slate-500 leading-relaxed">
          {t('This is also your account photo. A clear, front-facing photo works best. Countries whose CV format hides photos (such as the USA) will not show it.',
             'アカウント写真と共通です。正面のはっきりした写真が最適です。写真を表示しない形式の国（米国など）では表示されません。',
             'এটিই আপনার অ্যাকাউন্টের ছবি। পরিষ্কার সামনে-মুখের ছবি সবচেয়ে ভালো। যে দেশের CV ফরম্যাটে ছবি লুকানো থাকে (যেমন USA), সেখানে ছবি দেখানো হবে না।')}
        </p>
        {err && <p role="alert" className="text-xs text-rose-700">{err}</p>}
      </div>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onPick} />
      <button type="button" disabled={busy} onClick={() => ref.current?.click()}
        className="w-full sm:w-auto min-h-[44px] rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
        {busy ? t('Uploading…', 'アップロード中…', 'আপলোড হচ্ছে…') : user?.avatar_url ? t('Change photo', '写真を変更', 'ছবি বদলান') : t('Upload photo', '写真をアップロード', 'ছবি আপলোড করুন')}
      </button>
    </section>
  );
}

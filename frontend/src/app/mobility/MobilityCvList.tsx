'use client';
import { useLang } from '@/context/LanguageContext';
import { useAuthStore } from '@/store/authStore';
import { PUBLIC_API } from '@/lib/publicApi';
import Link from 'next/link';
import { useEffect, useState } from 'react';

// Public list of shared CVs (GET /public/mobility). Each row links to the
// existing public CV page (/cv/{token}). Only the short name, reference and
// headline come from the API; no phone, e-mail or address.

type Item = { token: string; ref: string | null; name: string | null; headline: string | null };

const COPY = {
  en: {
    title: 'Skilled worker profiles',
    sub: 'Profiles that the person has chosen to share and Tensai has checked.',
    empty: 'No profiles are shown yet.',
    loading: 'Loading profiles…',
    error: 'Profiles could not be loaded. Please try again later.',
    cta: 'Create your CV',
    ctaHelp: 'Make your account and build your CV. Your contact details stay private.',
    open: 'View CV',
    ref: 'Ref',
  },
  bn: {
    title: 'দক্ষ কর্মীদের প্রোফাইল',
    sub: 'যাঁরা নিজে শেয়ার করতে রাজি হয়েছেন এবং Tensai যাচাই করেছে, শুধু সেই প্রোফাইল।',
    empty: 'এখনো কোনো প্রোফাইল দেখানো হচ্ছে না।',
    loading: 'প্রোফাইল লোড হচ্ছে…',
    error: 'প্রোফাইল লোড করা যায়নি। পরে আবার চেষ্টা করুন।',
    cta: 'আপনার CV তৈরি করুন',
    ctaHelp: 'অ্যাকাউন্ট খুলুন ও CV তৈরি করুন। আপনার যোগাযোগের তথ্য গোপন থাকবে।',
    open: 'CV দেখুন',
    ref: 'রেফারেন্স',
  },
  ja: {
    title: '特定技能人材のプロフィール',
    sub: '本人が共有を許可し、Tensaiが確認したプロフィールのみ表示します。',
    empty: 'まだ表示できるプロフィールはありません。',
    loading: '読み込み中…',
    error: 'プロフィールを読み込めませんでした。後でもう一度お試しください。',
    cta: '履歴書を作成する',
    ctaHelp: 'アカウントを作成して履歴書を作成できます。連絡先は非公開です。',
    open: '履歴書を見る',
    ref: '参照番号',
  },
} as const;

export default function MobilityCvList() {
  const { lang } = useLang();
  const t = COPY[(lang as keyof typeof COPY) in COPY ? (lang as keyof typeof COPY) : 'en'];

  const user = useAuthStore(s => s.user);
  const token = useAuthStore(s => s.token);
  const isStudent = !!token && user?.gateway_type === 'student';
  const ctaHref = isStudent ? '/dashboard/student/cv' : '/auth/register?type=student';

  const [items, setItems] = useState<Item[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch(`${PUBLIC_API}/public/mobility`, { cache: 'no-store' })
      .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(d => { if (alive) setItems(Array.isArray(d?.items) ? d.items : []); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);

  return (
    <section className="max-w-5xl mx-auto px-4 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-slate-900">{t.title}</h2>
          <p className="text-sm text-slate-600 mt-1">{t.sub}</p>
        </div>
        <div className="flex flex-col items-start sm:items-end gap-1">
          <Link
            href={ctaHref}
            className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-md bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800"
          >
            {t.cta}
          </Link>
          <p className="text-xs text-slate-500">{t.ctaHelp}</p>
        </div>
      </div>

      {items === null && !failed && <p className="text-sm text-slate-500">{t.loading}</p>}
      {failed && <p className="text-sm text-rose-700">{t.error}</p>}
      {items !== null && !failed && items.length === 0 && (
        <p className="text-sm text-slate-500">{t.empty}</p>
      )}

      {items !== null && items.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {items.map(item => (
            <li key={item.token} className="rounded-lg border border-slate-200 bg-white p-4 flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-semibold text-slate-900">{item.name ?? '—'}</p>
                {item.ref && <p className="text-xs text-slate-500">{t.ref}: {item.ref}</p>}
              </div>
              {item.headline && <p className="text-sm text-slate-700">{item.headline}</p>}
              <Link
                href={`/cv/${encodeURIComponent(item.token)}`}
                className="self-start text-sm font-medium text-emerald-700 hover:underline min-h-[44px] inline-flex items-center"
              >
                {t.open} →
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

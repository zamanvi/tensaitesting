'use client';
import { useLang } from '@/context/LanguageContext';
import { useAuthStore } from '@/store/authStore';
import { PUBLIC_API } from '@/lib/publicApi';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

// Public list of shared CVs (GET /public/mobility). Each card links to the public
// CV page (/cv/{token}). The API sends only the short name, reference, headline,
// job, country, languages and verification status; never phone, e-mail or address.

type Item = {
  token: string;
  ref: string | null;
  name: string | null;
  headline: string | null;
  job: string | null;
  country: string | null;
  languages: string | null;
  verification: 'self_reported' | string;
};

const COPY = {
  en: {
    title: 'Skilled worker profiles',
    sub: 'Profiles that the person has chosen to share and Tensai has checked.',
    empty: 'No profiles are shown yet.',
    noMatch: 'No profiles match these filters.',
    loading: 'Loading profiles…',
    error: 'Profiles could not be loaded. Please try again later.',
    cta: 'Create your CV',
    ctaHelp: 'Make your account and build your CV. Your contact details stay private.',
    open: 'View CV',
    ref: 'Ref',
    job: 'Job',
    country: 'Country',
    languages: 'Languages',
    all: 'All',
    search: 'Search job',
    selfReported: 'Self-reported',
  },
  bn: {
    title: 'দক্ষ কর্মীদের প্রোফাইল',
    sub: 'যাঁরা নিজে শেয়ার করতে রাজি হয়েছেন এবং Tensai যাচাই করেছে, শুধু সেই প্রোফাইল।',
    empty: 'এখনো কোনো প্রোফাইল দেখানো হচ্ছে না।',
    noMatch: 'এই ফিল্টারে কোনো প্রোফাইল মিলছে না।',
    loading: 'প্রোফাইল লোড হচ্ছে…',
    error: 'প্রোফাইল লোড করা যায়নি। পরে আবার চেষ্টা করুন।',
    cta: 'আপনার CV তৈরি করুন',
    ctaHelp: 'অ্যাকাউন্ট খুলুন ও CV তৈরি করুন। আপনার যোগাযোগের তথ্য গোপন থাকবে।',
    open: 'CV দেখুন',
    ref: 'রেফারেন্স',
    job: 'কাজ',
    country: 'দেশ',
    languages: 'ভাষা',
    all: 'সব',
    search: 'কাজ খুঁজুন',
    selfReported: 'নিজে জানিয়েছেন',
  },
  ja: {
    title: '特定技能人材のプロフィール',
    sub: '本人が共有を許可し、Tensaiが確認したプロフィールのみ表示します。',
    empty: 'まだ表示できるプロフィールはありません。',
    noMatch: 'この条件に一致するプロフィールはありません。',
    loading: '読み込み中…',
    error: 'プロフィールを読み込めませんでした。後でもう一度お試しください。',
    cta: '履歴書を作成する',
    ctaHelp: 'アカウントを作成して履歴書を作成できます。連絡先は非公開です。',
    open: '履歴書を見る',
    ref: '参照番号',
    job: '職種',
    country: '国',
    languages: '言語',
    all: 'すべて',
    search: '職種で検索',
    selfReported: '本人申告',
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
  const [country, setCountry] = useState('');
  const [jobQuery, setJobQuery] = useState('');

  useEffect(() => {
    let alive = true;
    fetch(`${PUBLIC_API}/public/mobility`, { cache: 'no-store' })
      .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(d => { if (alive) setItems(Array.isArray(d?.items) ? d.items : []); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);

  const countries = useMemo(() => {
    const set = new Set<string>();
    (items ?? []).forEach(i => { if (i.country) set.add(i.country); });
    return Array.from(set).sort();
  }, [items]);

  const shown = useMemo(() => {
    const q = jobQuery.trim().toLowerCase();
    return (items ?? []).filter(i =>
      (!country || i.country === country) &&
      (!q || (i.job ?? '').toLowerCase().includes(q))
    );
  }, [items, country, jobQuery]);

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

      {items !== null && items.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-3">
          <label className="text-sm flex flex-col gap-1">
            <span className="text-slate-600">{t.country}</span>
            <select
              value={country}
              onChange={e => setCountry(e.target.value)}
              className="min-h-[44px] rounded-md border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">{t.all}</option>
              {countries.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="text-sm flex flex-col gap-1 flex-1">
            <span className="text-slate-600">{t.job}</span>
            <input
              type="search"
              value={jobQuery}
              onChange={e => setJobQuery(e.target.value)}
              placeholder={t.search}
              className="min-h-[44px] rounded-md border border-slate-300 bg-white px-3 text-sm"
            />
          </label>
        </div>
      )}

      {items === null && !failed && <p className="text-sm text-slate-500">{t.loading}</p>}
      {failed && <p className="text-sm text-rose-700">{t.error}</p>}
      {items !== null && !failed && items.length === 0 && (
        <p className="text-sm text-slate-500">{t.empty}</p>
      )}
      {items !== null && items.length > 0 && shown.length === 0 && (
        <p className="text-sm text-slate-500">{t.noMatch}</p>
      )}

      {shown.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {shown.map(item => (
            <li key={item.token} className="rounded-lg border border-slate-200 bg-white p-4 flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-semibold text-slate-900">{item.name ?? '—'}</p>
                {item.ref && <p className="text-xs text-slate-500">{t.ref}: {item.ref}</p>}
              </div>
              {item.headline && <p className="text-sm text-slate-700">{item.headline}</p>}
              <dl className="text-xs text-slate-600 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                {item.job && (<><dt className="text-slate-500">{t.job}</dt><dd>{item.job}</dd></>)}
                {item.country && (<><dt className="text-slate-500">{t.country}</dt><dd>{item.country}</dd></>)}
                {item.languages && (<><dt className="text-slate-500">{t.languages}</dt><dd>{item.languages}</dd></>)}
              </dl>
              {item.verification === 'self_reported' && (
                <span className="self-start rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{t.selfReported}</span>
              )}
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

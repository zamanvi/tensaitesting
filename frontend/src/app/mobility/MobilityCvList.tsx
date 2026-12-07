'use client';
import { useLang } from '@/context/LanguageContext';
import { useAuthStore } from '@/store/authStore';
import { PUBLIC_API } from '@/lib/publicApi';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

// Public list of shared CVs (GET /public/mobility). Each card links to the public
// CV page (/cv/{token}). The API sends only the short name, reference, headline,
// job, country, languages and verification status; never phone, e-mail or address.
// Records whose reference starts with SAMPLE_REF_PREFIX are placeholder data for layout
// checks; they are removed from admin before go-live.

const SAMPLE_REF_PREFIX = 'SMP';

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
    title: 'Shared CVs',
    sub: 'Only CVs the candidate made public, that Tensai has approved and that have no hold appear here.',
    empty: 'No CVs are shown yet.',
    noMatch: 'No CVs match these filters.',
    loading: 'Loading CVs…',
    error: 'CVs could not be loaded. Please try again later.',
    cta: 'Create your CV',
    ctaHelp: 'Create an account and build your CV. Your contact details stay private.',
    open: 'Open CV',
    ref: 'Ref',
    job: 'Trade',
    country: 'Country',
    languages: 'Languages',
    allTrades: 'All trades',
    allCountries: 'All countries',
    search: 'Search by trade, skill or ref',
    selfReported: 'Self-reported',
    public: 'Public',
    sample: 'Sample',
    samplePhoto: 'Sample photo',
    noPhoto: 'No photo',
    sampleNotice: 'This page contains sample data for layout checks. It will be removed before go-live.',
    disclaimer: 'Tensai is a consultancy and technology platform. We do not guarantee jobs or visas. Processing is handled by licensed partner agencies.',
  },
  bn: {
    title: 'শেয়ার করা CV',
    sub: 'যে CV প্রার্থী নিজে পাবলিক করেছেন, Tensai অনুমোদন দিয়েছে এবং যেখানে হোল্ড নেই, শুধু সেগুলো এখানে দেখাবে।',
    empty: 'এখনো কোনো CV দেখানো হচ্ছে না।',
    noMatch: 'এই ফিল্টারে কোনো CV মিলছে না।',
    loading: 'CV লোড হচ্ছে…',
    error: 'CV লোড করা যায়নি। পরে আবার চেষ্টা করুন।',
    cta: 'আপনার CV তৈরি করুন',
    ctaHelp: 'অ্যাকাউন্ট খুলে CV তৈরি করুন। আপনার যোগাযোগের তথ্য গোপন থাকবে।',
    open: 'CV খুলুন',
    ref: 'রেফারেন্স',
    job: 'ট্রেড',
    country: 'দেশ',
    languages: 'ভাষা',
    allTrades: 'সব ট্রেড',
    allCountries: 'সব দেশ',
    search: 'ট্রেড, স্কিল বা রেফারেন্স দিয়ে খুঁজুন',
    selfReported: 'নিজে জানিয়েছেন',
    public: 'পাবলিক',
    sample: 'নমুনা',
    samplePhoto: 'নমুনা ছবি',
    noPhoto: 'ছবি নেই',
    sampleNotice: 'এই পাতায় লেআউট যাচাইয়ের জন্য নমুনা ডেটা আছে। লাইভ করার আগে সরিয়ে দেওয়া হবে।',
    disclaimer: 'Tensai একটি পরামর্শদাতা ও প্রযুক্তি প্ল্যাটফর্ম। চাকরি বা ভিসার নিশ্চয়তা দিই না। প্রসেসিং লাইসেন্সপ্রাপ্ত পার্টনার এজেন্সির মাধ্যমে হয়।',
  },
  ja: {
    title: '共有された履歴書',
    sub: '本人が公開を選び、Tensaiが承認し、保留でないものだけを表示します。',
    empty: 'まだ表示できる履歴書はありません。',
    noMatch: 'この条件に一致する履歴書はありません。',
    loading: '読み込み中…',
    error: '履歴書を読み込めませんでした。後でもう一度お試しください。',
    cta: '履歴書を作成する',
    ctaHelp: 'アカウントを作成して履歴書を作成できます。連絡先は非公開です。',
    open: '履歴書を見る',
    ref: '参照番号',
    job: '職種',
    country: '国',
    languages: '言語',
    allTrades: 'すべての職種',
    allCountries: 'すべての国',
    search: '職種・スキル・参照番号で検索',
    selfReported: '本人申告',
    public: '公開中',
    sample: 'サンプル',
    samplePhoto: 'サンプル写真',
    noPhoto: '写真なし',
    sampleNotice: 'このページにはレイアウト確認用のサンプルデータがあります。公開前に削除します。',
    disclaimer: 'Tensaiは相談・技術プラットフォームです。就職やビザを保証しません。手続きは認可を受けた提携機関が行います。',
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
  const [trade, setTrade] = useState('');
  const [country, setCountry] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    let alive = true;
    fetch(`${PUBLIC_API}/public/mobility`, { cache: 'no-store' })
      .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(d => { if (alive) setItems(Array.isArray(d?.items) ? d.items : []); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);

  const trades = useMemo(() => {
    const set = new Set<string>();
    (items ?? []).forEach(i => { if (i.job) set.add(i.job); });
    return Array.from(set).sort();
  }, [items]);

  const countries = useMemo(() => {
    const set = new Set<string>();
    (items ?? []).forEach(i => { if (i.country) set.add(i.country); });
    return Array.from(set).sort();
  }, [items]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (items ?? []).filter(i =>
      (!trade || i.job === trade) &&
      (!country || i.country === country) &&
      (!q || [i.name, i.ref, i.job, i.headline].some(v => (v ?? '').toLowerCase().includes(q)))
    );
  }, [items, trade, country, query]);

  const hasSample = (items ?? []).some(i => (i.ref ?? '').startsWith(SAMPLE_REF_PREFIX));
  const selectCls = 'min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm';

  return (
    <section className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-slate-900">{t.title}</h2>
          <p className="text-sm text-slate-600 mt-1 max-w-xl">{t.sub}</p>
        </div>
        <div className="flex flex-col items-start sm:items-end gap-1">
          <Link
            href={ctaHref}
            className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-lg bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800"
          >
            {t.cta}
          </Link>
          <p className="text-xs text-slate-500 sm:text-right max-w-xs">{t.ctaHelp}</p>
        </div>
      </div>

      {hasSample && (
        <p className="rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600">{t.sampleNotice}</p>
      )}

      {items !== null && items.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={t.search}
            aria-label={t.search}
            className={`${selectCls} w-full`}
          />
          <select value={trade} onChange={e => setTrade(e.target.value)} aria-label={t.job} className={selectCls}>
            <option value="">{t.allTrades}</option>
            {trades.map(x => <option key={x} value={x}>{x}</option>)}
          </select>
          <select value={country} onChange={e => setCountry(e.target.value)} aria-label={t.country} className={selectCls}>
            <option value="">{t.allCountries}</option>
            {countries.map(x => <option key={x} value={x}>{x}</option>)}
          </select>
        </div>
      )}

      {items === null && !failed && <p className="text-sm text-slate-500">{t.loading}</p>}
      {failed && <p className="text-sm text-rose-700">{t.error}</p>}
      {items !== null && !failed && items.length === 0 && <p className="text-sm text-slate-500">{t.empty}</p>}
      {items !== null && items.length > 0 && shown.length === 0 && <p className="text-sm text-slate-500">{t.noMatch}</p>}

      {shown.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map(item => {
            const isSample = (item.ref ?? '').startsWith(SAMPLE_REF_PREFIX);
            const displayName = item.name ?? '—';
            return (
              <li key={item.token} className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <div aria-hidden="true" className="h-16 w-14 shrink-0 rounded-lg bg-slate-100 flex items-center justify-center p-1 text-center text-[11px] text-slate-500">
                    {isSample ? t.samplePhoto : t.noPhoto}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{displayName}</p>
                    {item.ref && <p className="text-xs text-slate-500">{t.ref}: {item.ref}{isSample ? ` · ${t.sample}` : ''}</p>}
                  </div>
                </div>

                {item.headline && <p className="text-sm text-slate-700">{item.headline}</p>}

                <dl className="text-xs text-slate-600 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                  {item.job && (<><dt className="text-slate-500">{t.job}</dt><dd>{item.job}</dd></>)}
                  {item.country && (<><dt className="text-slate-500">{t.country}</dt><dd>{item.country}</dd></>)}
                  {item.languages && (<><dt className="text-slate-500">{t.languages}</dt><dd>{item.languages}</dd></>)}
                </dl>

                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">{t.public}</span>
                  {item.verification === 'self_reported' && (
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">{t.selfReported}</span>
                  )}
                  {isSample && (
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs text-amber-800">{t.sample}</span>
                  )}
                </div>

                <Link
                  href={`/cv/${encodeURIComponent(item.token)}`}
                  className="self-start text-sm font-medium text-emerald-700 hover:underline min-h-[44px] inline-flex items-center"
                >
                  {t.open} →
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-xs text-slate-500 leading-relaxed">{t.disclaimer}</p>
    </section>
  );
}

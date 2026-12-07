'use client';
import { useLang } from '@/context/LanguageContext';
import { useAuthStore } from '@/store/authStore';
import { PUBLIC_API } from '@/lib/publicApi';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

// Public directory of shared CVs (GET /public/mobility). Layout follows the agreed
// prototype: hero, filter bar, count line and a card grid. Each card opens the public
// CV page (/cv/{token}). The API sends only the short name, reference, headline, trade,
// country and languages; never phone, e-mail or address.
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
  photo?: string | null;
  docs?: number;
  verification: 'self_reported' | 'checked' | string;
};

type Copy = { en: string; bn: string; ja: string };
const tr = (lang: string, v: Copy) => (lang === 'bn' ? v.bn : lang === 'ja' ? v.ja : v.en);

const C = {
  heroBadge: { en: 'Tensai Skilled Worker Mobility', bn: 'Tensai দক্ষ কর্মী মোবিলিটি', ja: 'Tensai 技能実習・特定技能モビリティ' },
  heroTitle: {
    en: 'Explore structured candidate CVs and practical work proof',
    bn: 'যাচাইকৃত দক্ষ কর্মীদের স্ট্রাকচার্ড সিভি ও বাস্তব কাজের প্রমাণ দেখুন',
    ja: '構造化された候補者の履歴書と実技の証明をご覧ください',
  },
  heroSub: {
    en: 'Visitors and employers can browse standardized CVs without creating an account. Candidate contact details stay private; every inquiry goes through Tensai staff.',
    bn: 'সাধারণ ভিজিটর ও নিয়োগকর্তারা কোনো অ্যাকাউন্ট ছাড়াই ক্যান্ডিডেটদের গোছানো সিভি দেখতে পারবেন। ক্যান্ডিডেটের ব্যক্তিগত যোগাযোগ গোপন থাকে; সব ইনকোয়ারি Tensai স্টাফের মাধ্যমে হয়।',
    ja: '訪問者や雇用主はアカウントなしで標準化された履歴書を閲覧できます。候補者の連絡先は非公開で、すべての問い合わせはTensaiスタッフを通じて行われます。',
  },
  heroCta: { en: 'View a sample CV', bn: 'একটি নমুনা সিভি দেখুন', ja: 'サンプルの履歴書を見る' },
  createCta: { en: 'Create your CV', bn: 'আপনার CV তৈরি করুন', ja: '履歴書を作成する' },
  workflowTitle: { en: 'How it works', bn: 'কীভাবে কাজ করে', ja: '仕組み' },
  step1: {
    en: 'A standard CV built on the Tensai form, not an outside PDF.',
    bn: 'Tensai-এর নিজস্ব ফরমে তৈরি স্ট্যান্ডার্ড সিভি, বাইরের PDF নয়।',
    ja: 'Tensaiの専用フォームで作成された標準の履歴書です。外部のPDFではありません。',
  },
  step2: {
    en: 'Staff check the details. Each work item shows whether it is confirmed or self-reported.',
    bn: 'স্টাফ তথ্য যাচাই করেন। প্রতিটি কাজের তথ্য নিশ্চিত না স্ব-ঘোষিত, তা আলাদাভাবে দেখানো হয়।',
    ja: 'スタッフが内容を確認します。各職歴が確認済みか本人申告かを表示します。',
  },
  step3: {
    en: 'Contact Tensai from a CV and the request goes to the Tensai admin panel and WhatsApp.',
    bn: 'সিভি থেকে Tensai-এর সঙ্গে যোগাযোগ করলে অনুরোধ Tensai অ্যাডমিন প্যানেল ও হোয়াটসঅ্যাপে যায়।',
    ja: '履歴書からTensaiに連絡すると、依頼はTensai管理画面とWhatsAppに届きます。',
  },
  searchPh: { en: 'Search by trade, skill or ref', bn: 'ট্রেড, স্কিল বা রেফারেন্স দিয়ে খুঁজুন', ja: '職種・スキル・参照番号で検索' },
  allTrades: { en: 'All trades', bn: 'সব ট্রেড', ja: 'すべての職種' },
  allLangs: { en: 'All languages', bn: 'সব ভাষা', ja: 'すべての言語' },
  dirHeading: { en: 'Public candidate CV directory', bn: 'পাবলিক ক্যান্ডিডেট সিভি ডিরেক্টরি', ja: '公開候補者履歴書ディレクトリ' },
  dirSub: {
    en: 'Click any card to open the full CV and practical proof.',
    bn: 'যেকোনো কার্ডে ক্লিক করে পূর্ণ সিভি ও বাস্তব কাজের প্রমাণ দেখুন।',
    ja: 'カードをクリックすると、履歴書全文と実技の証明を表示します。',
  },
  showing: { en: 'Showing', bn: 'দেখানো হচ্ছে', ja: '表示中' },
  cvs: { en: 'Public CVs', bn: 'টি পাবলিক সিভি', ja: '件の公開履歴書' },
  loading: { en: 'Loading CVs…', bn: 'CV লোড হচ্ছে…', ja: '読み込み中…' },
  error: { en: 'CVs could not be loaded. Please try again later.', bn: 'CV লোড করা যায়নি। পরে আবার চেষ্টা করুন।', ja: '履歴書を読み込めませんでした。後でもう一度お試しください。' },
  empty: { en: 'No CVs are shown yet.', bn: 'এখনো কোনো CV দেখানো হচ্ছে না।', ja: 'まだ表示できる履歴書はありません。' },
  noMatch: { en: 'No CVs match these filters. Try changing the search or filter.', bn: 'এই ফিল্টারে কোনো CV মিলছে না। খোঁজ বা ফিল্টার বদলে দেখুন।', ja: 'この条件に一致する履歴書はありません。検索条件を変えてください。' },
  sampleNotice: {
    en: 'This page contains sample data for layout checks. It will be removed before go-live.',
    bn: 'এই পাতায় লেআউট যাচাইয়ের জন্য নমুনা ডেটা আছে। লাইভ করার আগে সরিয়ে দেওয়া হবে।',
    ja: 'このページにはレイアウト確認用のサンプルデータがあります。公開前に削除します。',
  },
  public: { en: 'Public', bn: 'পাবলিক', ja: '公開中' },
  checked: { en: 'Checked by Tensai', bn: 'Tensai যাচাই করেছে', ja: 'Tensaiが確認済み' },
  partlyChecked: { en: 'Some items checked', bn: 'কিছু তথ্য যাচাইকৃত', ja: '一部確認済み' },
  quickJapan: { en: 'Japan ready', bn: 'জাপানের জন্য প্রস্তুত', ja: '日本向け' },
  quickCare: { en: 'Caregiver / Kaigo', bn: 'কেয়ারগিভার / কাইগো', ja: '介護' },
  quickWeld: { en: 'Welder / CNC', bn: 'ওয়েল্ডার / CNC', ja: '溶接・CNC' },
  quickChecked: { en: 'Checked items', bn: 'যাচাইকৃত তথ্য', ja: '確認済みあり' },
  quickAll: { en: 'All', bn: 'সব', ja: 'すべて' },
  docs: { en: 'Docs', bn: 'প্রমাণপত্র', ja: '書類' },
  selfReported: { en: 'Self-reported', bn: 'নিজে জানিয়েছেন', ja: '本人申告' },
  sample: { en: 'Sample', bn: 'নমুনা', ja: 'サンプル' },
  samplePhoto: { en: 'Sample photo', bn: 'নমুনা ছবি', ja: 'サンプル写真' },
  noPhoto: { en: 'No photo', bn: 'ছবি নেই', ja: '写真なし' },
  ref: { en: 'Ref', bn: 'রেফারেন্স', ja: '参照番号' },
  trade: { en: 'Trade', bn: 'ট্রেড', ja: '職種' },
  country: { en: 'Country', bn: 'দেশ', ja: '国' },
  languages: { en: 'Languages', bn: 'ভাষা', ja: '言語' },
  viewCv: { en: 'View full CV →', bn: 'সম্পূর্ণ সিভি দেখুন →', ja: '履歴書全文を見る →' },
  disclaimer: {
    en: 'Tensai is a consultancy and technology platform. We do not guarantee jobs or visas. Processing is handled by licensed partner agencies.',
    bn: 'Tensai একটি পরামর্শদাতা ও প্রযুক্তি প্ল্যাটফর্ম। চাকরি বা ভিসার নিশ্চয়তা দিই না। প্রসেসিং লাইসেন্সপ্রাপ্ত পার্টনার এজেন্সির মাধ্যমে হয়।',
    ja: 'Tensaiは相談・技術プラットフォームです。就職やビザを保証しません。手続きは認可を受けた提携機関が行います。',
  },
};

export default function MobilityCvList() {
  const { lang } = useLang();
  const T = (v: Copy) => tr(lang, v);

  const user = useAuthStore(s => s.user);
  const token = useAuthStore(s => s.token);
  const isStudent = !!token && user?.gateway_type === 'student';
  const ctaHref = isStudent ? '/dashboard/student/cv' : '/auth/register?type=student';

  const [items, setItems] = useState<Item[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [trade, setTrade] = useState('');
  const [language, setLanguage] = useState('');
  const [query, setQuery] = useState('');
  const [quick, setQuick] = useState('');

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

  const languageOptions = useMemo(() => {
    const set = new Set<string>();
    (items ?? []).forEach(i =>
      (i.languages ?? '').split(/[,/]+/).map(s => s.trim()).filter(Boolean).forEach(s => set.add(s))
    );
    return Array.from(set).sort();
  }, [items]);

  // One-click shortcuts above the list. Each one is a simple test on the public card data.
  const quickTests: Record<string, (i: Item) => boolean> = {
    japan: i => /japan/i.test(i.country ?? ''),
    care: i => /care|kaigo/i.test(i.job ?? ''),
    weld: i => /weld|cnc/i.test(i.job ?? ''),
    checked: i => i.verification === 'checked' || (i.docs ?? 0) > 0,
  };
  const quickPills: { key: string; label: Copy }[] = [
    { key: '', label: C.quickAll },
    { key: 'japan', label: C.quickJapan },
    { key: 'care', label: C.quickCare },
    { key: 'weld', label: C.quickWeld },
    { key: 'checked', label: C.quickChecked },
  ];

  // Language tests such as JLPT N4 or JFT-Basic A2, shown as small tags on the card.
  const certTags = (v: string | null) =>
    Array.from(new Set((v ?? '').match(/JLPT\s?N[1-5]|JFT[-\s]?Basic(?:\s?A\d)?|NAT[-\s]?TEST\s?\d?Q?/gi) ?? [])).slice(0, 3);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (items ?? []).filter(i =>
      (!quick || quickTests[quick](i)) &&
      (!trade || i.job === trade) &&
      (!language || (i.languages ?? '').includes(language)) &&
      (!q || [i.name, i.ref, i.job, i.headline].some(v => (v ?? '').toLowerCase().includes(q)))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, trade, language, query, quick]);

  const hasSample = (items ?? []).some(i => (i.ref ?? '').startsWith(SAMPLE_REF_PREFIX));
  const firstToken = items && items.length > 0 ? items[0].token : null;
  const field = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f4c81]/20 focus:border-[#0f4c81]';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Hero */}
      <section className="rounded-3xl bg-gradient-to-br from-[#0f172a] via-[#092c4c] to-[#0f4c81] text-white p-6 sm:p-10 shadow-lg">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-sky-200">
              <span>{T(C.heroBadge)}</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">{T(C.heroTitle)}</h1>
            <p className="text-sm sm:text-base text-slate-200 max-w-2xl leading-relaxed">{T(C.heroSub)}</p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              {firstToken && (
                <Link href={`/cv/${encodeURIComponent(firstToken)}`}
                  className="px-5 py-3 rounded-xl bg-white text-[#0f172a] hover:bg-sky-50 font-bold text-sm shadow transition">
                  {T(C.heroCta)}
                </Link>
              )}
              <Link href={ctaHref}
                className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-sm transition">
                {T(C.createCta)}
              </Link>
            </div>
          </div>
          <div className="lg:col-span-4 bg-white/10 backdrop-blur border border-white/15 rounded-2xl p-5 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-sky-200">{T(C.workflowTitle)}</div>
            <ul className="space-y-2.5 text-xs sm:text-sm text-slate-100">
              {[C.step1, C.step2, C.step3].map((s, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-400/20 text-emerald-300 font-bold flex items-center justify-center shrink-0 mt-0.5">{idx + 1}</span>
                  <span>{T(s)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Filter and search bar */}
      {items !== null && items.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
            <div className="lg:col-span-6">
              <input type="search" value={query} onChange={e => setQuery(e.target.value)}
                placeholder={T(C.searchPh)} aria-label={T(C.searchPh)} className={field} />
            </div>
            <div className="lg:col-span-3">
              <select value={trade} onChange={e => setTrade(e.target.value)} aria-label={T(C.trade)} className={field}>
                <option value="">{T(C.allTrades)}</option>
                {trades.map(x => <option key={x} value={x}>{x}</option>)}
              </select>
            </div>
            <div className="lg:col-span-3">
              <select value={language} onChange={e => setLanguage(e.target.value)} aria-label={T(C.languages)} className={field}>
                <option value="">{T(C.allLangs)}</option>
                {languageOptions.map(x => <option key={x} value={x}>{x}</option>)}
              </select>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-3.5">
            {quickPills.map(p => (
              <button key={p.key || 'all'} type="button" onClick={() => setQuick(p.key)} aria-pressed={quick === p.key}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${quick === p.key ? 'bg-[#0f4c81] text-white border-[#0f4c81]' : 'bg-white text-slate-700 border-slate-200 hover:border-[#0f4c81]/50'}`}>
                {T(p.label)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Directory header and count */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">{T(C.dirHeading)}</h2>
          <p className="text-xs sm:text-sm text-slate-500">{T(C.dirSub)}</p>
        </div>
        {items !== null && items.length > 0 && (
          <div className="px-3 py-1 rounded-full bg-slate-200/70 text-slate-700 text-xs font-bold">
            {lang === 'bn' ? `${shown.length}${T(C.cvs)} ${T(C.showing)}` : `${T(C.showing)} ${shown.length} ${T(C.cvs)}`}
          </div>
        )}
      </div>

      {items === null && !failed && <p className="text-sm text-slate-500">{T(C.loading)}</p>}
      {failed && <p className="text-sm text-rose-700">{T(C.error)}</p>}
      {items !== null && !failed && items.length === 0 && <p className="text-sm text-slate-500">{T(C.empty)}</p>}
      {items !== null && items.length > 0 && shown.length === 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <p className="text-sm text-slate-500">{T(C.noMatch)}</p>
        </div>
      )}

      {/* Card grid */}
      {shown.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {shown.map(item => {
            const isSample = (item.ref ?? '').startsWith(SAMPLE_REF_PREFIX);
            return (
              <Link key={item.token} href={`/cv/${encodeURIComponent(item.token)}`}
                className="group bg-white rounded-2xl border border-slate-200 hover:border-[#0f4c81]/50 p-5 shadow-sm hover:shadow-lg transition-all duration-200 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      {T(C.public)}
                    </span>
                    {isSample && (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                        {T(C.sample)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-start gap-4">
                    <div aria-hidden="true" className="w-20 h-24 rounded-xl border border-slate-200 shrink-0 bg-slate-100 overflow-hidden flex items-center justify-center text-center text-[11px] text-slate-500">
                      {item.photo ? <img src={item.photo} alt="" className="w-full h-full object-cover" /> : (isSample ? T(C.samplePhoto) : T(C.noPhoto))}
                    </div>
                    <div className="min-w-0">
                      {item.ref && <div className="text-[11px] font-bold text-slate-400 tracking-wide">{item.ref}</div>}
                      <h3 className="text-base font-extrabold text-slate-900 group-hover:text-[#0f4c81] transition truncate">{item.name ?? '—'}</h3>
                      {item.job && <div className="text-xs font-bold text-[#0f4c81] mt-0.5">{item.job}</div>}
                      <div className="mt-2 space-y-1 text-xs text-slate-600">
                        {item.country && (<div><span className="text-slate-400">{T(C.country)}:</span> <strong>{item.country}</strong></div>)}
                      </div>
                      {certTags(item.languages).length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {certTags(item.languages).map(t => (
                            <span key={t} className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 border border-sky-100 text-[11px] font-bold">{t}</span>
                          ))}
                        </div>
                      ) : item.languages && (
                        <div className="mt-2 text-xs text-slate-600"><span className="text-slate-400">{T(C.languages)}:</span> <strong>{item.languages}</strong></div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className={`text-[11px] font-semibold ${item.verification === 'checked' ? 'text-emerald-700' : 'text-slate-500'}`}>{item.verification === 'checked' ? `✓ ${T(C.partlyChecked)}` : T(C.selfReported)}</span>
                    {(item.docs ?? 0) > 0 && (
                      <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">{T(C.docs)} {item.docs}</span>
                    )}
                  </span>
                  <span className="px-3 py-1.5 rounded-xl bg-[#0f4c81] group-hover:bg-[#0c3b64] text-white text-xs font-bold transition">
                    {T(C.viewCv)}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <div className="space-y-1">
        <p className="text-xs text-slate-500 leading-relaxed">{T(C.disclaimer)}</p>
        {hasSample && <p className="text-[11px] text-slate-400">{T(C.sampleNotice)}</p>}
      </div>
    </div>
  );
}

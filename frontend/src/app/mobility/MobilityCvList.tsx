'use client';
import { useLang } from '@/context/LanguageContext';
import { useAuthStore } from '@/store/authStore';
import { PUBLIC_API } from '@/lib/publicApi';
import Link from 'next/link';
import { Bookmark, BookmarkCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

// Public directory of shared CVs (GET /public/mobility). Layout: compact hero, one search bar
// with keyword chips built from the real data, a count line with a Shortlist filter, and a
// two-column card grid. Each card opens the public CV page (/cv/{token}). The API sends only
// the short name, reference, headline, trade, country, experience, skills and languages;
// never phone, e-mail or address. The shortlist lives in this browser only (localStorage).
// Records whose reference starts with SAMPLE_REF_PREFIX are placeholder data for layout
// checks; they are removed from admin before go-live.

const SAMPLE_REF_PREFIX = 'SMP';
const SHORTLIST_KEY = 'tensai_mobility_shortlist';

type Item = {
  token: string;
  ref: string | null;
  name: string | null;
  headline: string | null;
  job: string | null;
  country: string | null;
  languages: string | null;
  experience?: string | null;
  has_video?: boolean;
  skills?: string | null;
  photo?: string | null;
  docs?: number;
  verification: 'self_reported' | 'checked' | string;
};

type Copy = { en: string; bn: string; ja: string };
const tr = (lang: string, v: Copy) => (lang === 'bn' ? v.bn : lang === 'ja' ? v.ja : v.en);

const C = {
  heroTitle: {
    en: 'Hire Verified Skilled Workers with Practical Proof.',
    bn: 'বাস্তব কাজের প্রমাণসহ যাচাইকৃত দক্ষ কর্মী নিয়োগ করুন।',
    ja: '実技の証明つきの確認済み技能労働者を採用。',
  },
  heroSub: {
    en: 'Browse standardized CVs with checked documents and real work videos. Every inquiry is handled directly by Tensai staff.',
    bn: 'যাচাইকৃত কাগজপত্র ও বাস্তব কাজের ভিডিওসহ গোছানো সিভি দেখুন। সব ইনকোয়ারি সরাসরি Tensai স্টাফ সামলায়।',
    ja: '確認済み書類と実技動画つきの標準化された履歴書を閲覧できます。すべての問い合わせはTensaiスタッフが直接対応します。',
  },
  home: { en: 'Home', bn: 'হোম', ja: 'ホーム' },
  browse: { en: 'Browse Candidates', bn: 'ক্যান্ডিডেট দেখুন', ja: '候補者を見る' },
  createCta: { en: 'Create Your CV', bn: 'আপনার CV তৈরি করুন', ja: '履歴書を作成' },
  badge: { en: 'Overseas Skilled Mobility • Japan, Europe & Global', bn: 'ওভারসিজ দক্ষ কর্মী মোবিলিটি • জাপান, ইউরোপ ও গ্লোবাল', ja: '海外技能モビリティ • 日本・欧州・グローバル' },
  point1: { en: 'Verified Candidate Data', bn: 'যাচাইকৃত ক্যান্ডিডেট তথ্য', ja: '確認済みの候補者データ' },
  point2: { en: 'Lifetime CV Access', bn: 'আজীবন CV অ্যাক্সেস', ja: '履歴書の生涯アクセス' },
  point3: { en: 'Practical Work Videos', bn: 'বাস্তব কাজের ভিডিও', ja: '実技の動画' },
  point4: { en: 'Direct Tensai Coordination', bn: 'সরাসরি Tensai সমন্বয়', ja: 'Tensaiによる直接調整' },
  searchPh: { en: 'Search by keyword: e.g. Japan, Caregiver, JLPT N4, Welding, CNC, Video...', bn: 'কীওয়ার্ড দিয়ে খুঁজুন: যেমন Japan, Caregiver, JLPT N4, Welding, CNC, Video...', ja: 'キーワード検索：例 Japan, Caregiver, JLPT N4, Welding, CNC, Video...' },
  keywords: { en: 'Keywords:', bn: 'কীওয়ার্ড:', ja: 'キーワード:' },
  all: { en: 'All', bn: 'সব', ja: 'すべて' },
  videoChip: { en: 'Video Proof', bn: 'ভিডিও প্রমাণ', ja: '動画の証明' },
  heading: { en: 'Available Candidates', bn: 'উপলব্ধ ক্যান্ডিডেট', ja: '候補者一覧' },
  shortlisted: { en: 'Shortlisted', bn: 'শর্টলিস্ট', ja: '候補リスト' },
  shortlist: { en: 'Shortlist', bn: 'শর্টলিস্ট', ja: '候補に追加' },
  shortlistedOne: { en: 'Shortlisted', bn: 'শর্টলিস্টে আছে', ja: '追加済み' },
  video: { en: 'Video', bn: 'ভিডিও', ja: '動画' },
  loading: { en: 'Loading CVs…', bn: 'CV লোড হচ্ছে…', ja: '読み込み中…' },
  error: { en: 'CVs could not be loaded. Please try again later.', bn: 'CV লোড করা যায়নি। পরে আবার চেষ্টা করুন।', ja: '履歴書を読み込めませんでした。後でもう一度お試しください。' },
  empty: { en: 'No CVs are shown yet.', bn: 'এখনো কোনো CV দেখানো হচ্ছে না।', ja: 'まだ表示できる履歴書はありません。' },
  noMatch: { en: 'No CVs match this search. Try another keyword.', bn: 'এই খোঁজে কোনো CV মিলছে না। অন্য কীওয়ার্ড চেষ্টা করুন।', ja: '一致する履歴書がありません。別のキーワードをお試しください。' },
  noShortlist: { en: 'Your shortlist is empty. Tap Shortlist on a card to save it on this device.', bn: 'আপনার শর্টলিস্ট খালি। কার্ডে Shortlist চাপলে এই ডিভাইসে সেভ হবে।', ja: '候補リストは空です。カードの「候補に追加」を押すとこの端末に保存されます。' },
  sampleNotice: {
    en: 'This page contains sample data for layout checks. It will be removed before go-live.',
    bn: 'এই পাতায় লেআউট যাচাইয়ের জন্য নমুনা ডেটা আছে। লাইভ করার আগে সরিয়ে দেওয়া হবে।',
    ja: 'このページにはレイアウト確認用のサンプルデータがあります。公開前に削除します。',
  },
  sample: { en: 'Sample', bn: 'নমুনা', ja: 'サンプル' },
  checked: { en: 'Verified Items', bn: 'যাচাইকৃত তথ্য', ja: '確認済み項目' },
  selfReported: { en: 'Self-reported', bn: 'নিজে জানিয়েছেন', ja: '本人申告' },
  docs: { en: 'Docs', bn: 'প্রমাণপত্র', ja: '書類' },
  exp: { en: 'yrs exp', bn: 'বছরের অভিজ্ঞতা', ja: '年の経験' },
  viewCv: { en: 'View Full CV →', bn: 'সম্পূর্ণ সিভি দেখুন →', ja: '履歴書全文を見る →' },
  disclaimer: {
    en: 'Tensai is a consultancy and technology platform. We do not guarantee jobs or visas. Processing is handled by licensed partner agencies.',
    bn: 'Tensai একটি পরামর্শদাতা ও প্রযুক্তি প্ল্যাটফর্ম। চাকরি বা ভিসার নিশ্চয়তা দিই না। প্রসেসিং লাইসেন্সপ্রাপ্ত পার্টনার এজেন্সির মাধ্যমে হয়।',
    ja: 'Tensaiは相談・技術プラットフォームです。就職やビザを保証しません。手続きは認可を受けた提携機関が行います。',
  },
};

// Plain placeholder avatar for candidates without a photo.
function DefaultAvatar() {
  return (
    <svg viewBox="0 0 56 56" className="w-full h-full" aria-hidden="true">
      <rect width="56" height="56" fill="#fdf0c4" />
      <circle cx="28" cy="22" r="9" fill="#f2c9a5" />
      <path d="M10 56c0-12 8-18 18-18s18 6 18 18z" fill="#13294b" />
    </svg>
  );
}

export default function MobilityCvList() {
  const { lang } = useLang();
  const T = (v: Copy) => tr(lang, v);

  const user = useAuthStore(s => s.user);
  const token = useAuthStore(s => s.token);
  const isStudent = !!token && user?.gateway_type === 'student';
  const ctaHref = isStudent ? '/dashboard/student/cv' : '/auth/register?type=student';

  const [items, setItems] = useState<Item[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [chip, setChip] = useState('');
  const [onlyShortlist, setOnlyShortlist] = useState(false);
  const [saved, setSaved] = useState<string[]>([]);

  useEffect(() => {
    let alive = true;
    fetch(`${PUBLIC_API}/public/mobility`, { cache: 'no-store' })
      .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(d => { if (alive) setItems(Array.isArray(d?.items) ? d.items : []); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);

  // Shortlist is a light per-device convenience; storage can be blocked, so every access is guarded.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SHORTLIST_KEY);
      const list = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list)) setSaved(list.filter((x: unknown): x is string => typeof x === 'string'));
    } catch { /* ignore */ }
  }, []);

  const toggleSaved = (t: string) => {
    setSaved(prev => {
      const next = prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t];
      try { localStorage.setItem(SHORTLIST_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };

  // Keyword chips as designed. Each one searches the card data for that word; Video Proof
  // shows candidates that have a practical video (sample cards count as having one).
  const CHIPS = ['Japan', 'Caregiver', 'Welder', 'CNC', 'JLPT N4'];
  const hasVideo = (i: Item) => !!i.has_video || (i.ref ?? '').startsWith(SAMPLE_REF_PREFIX);
  const hay = (i: Item) => [i.name, i.ref, i.job, i.headline, i.country, i.languages, i.skills].map(v => (v ?? '')).join(' ').toLowerCase();

  // Tags as on the design: each language entry as written ("Japanese JLPT N4", "English"),
  // then the first listed skills, four in all.
  const tagsFor = (i: Item) => {
    const split = (v: string | null | undefined) => (v ?? '').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean);
    return Array.from(new Set([...split(i.languages), ...split(i.skills)])).slice(0, 4);
  };

  // "8", "8 years" or "8 yrs" all read "8 yrs exp"; any other wording is shown as typed.
  const expText = (v: string) => {
    const m = v.match(/^\s*(\d{1,2})(?:\s*\+)?\s*(?:years?|yrs?|বছর)?\s*$/i);
    return m ? `${m[1]} ${T(C.exp)}` : `${v} ${lang === 'en' ? 'exp' : ''}`.trim();
  };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (items ?? []).filter(i => {
      if (onlyShortlist && !saved.includes(i.token)) return false;
      if (chip === '__video') { if (!hasVideo(i)) return false; }
      else if (chip) {
        const want = chip === 'Welder' ? ['weld'] : chip === 'Caregiver' ? ['care', 'kaigo'] : [chip.toLowerCase()];
        if (!want.some(w => hay(i).includes(w))) return false;
      }
      if (!q) return true;
      if (q === 'video') return hasVideo(i);
      return hay(i).includes(q);
    });
  }, [items, query, chip, onlyShortlist, saved]);

  const hasSample = (items ?? []).some(i => (i.ref ?? '').startsWith(SAMPLE_REF_PREFIX));
  const total = items?.length ?? 0;

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-5 sm:space-y-6 overflow-x-hidden">
      {/* Way out: back to the Tensai home page */}
      <nav aria-label="Site" className="-mb-1">
        <Link href="/" className="inline-flex items-center gap-1.5 px-3 py-2 -ml-3 rounded-xl text-sm font-bold text-[#10294a] hover:bg-slate-100">
          <span aria-hidden="true">←</span>{T(C.home)}
        </Link>
      </nav>

      {/* Hero */}
      <section className="rounded-3xl bg-[#10294a] text-white p-6 sm:p-8 shadow-lg">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex max-w-full items-center gap-2 px-3 py-1.5 rounded-xl sm:rounded-full bg-white/10 border border-white/15 text-[10px] sm:text-[11px] leading-snug font-bold uppercase tracking-wide text-slate-100">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />{T(C.badge)}
            </div>
            <h1 className="mt-4 text-[22px] sm:text-3xl font-extrabold tracking-tight leading-tight max-w-xl">{T(C.heroTitle)}</h1>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <a href="#candidates"
                className="px-5 py-2.5 rounded-xl bg-white text-[#0f172a] hover:bg-sky-50 font-bold text-sm transition">
                {T(C.browse)}
              </a>
              <Link href={ctaHref}
                className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-sm transition">
                {T(C.createCta)}
              </Link>
            </div>
          </div>
          <div className="lg:col-span-5 lg:justify-self-end w-full lg:max-w-sm rounded-2xl bg-white text-slate-800 p-5 shadow">
            <ul className="space-y-2.5">
              {[C.point1, C.point2, C.point3, C.point4].map((p, idx) => (
                <li key={idx} className="flex items-center gap-2.5 text-sm font-bold text-slate-700">
                  <span className="w-5 h-5 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-600 text-xs flex items-center justify-center shrink-0">✓</span>
                  {T(p)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Search and keyword chips */}
      {items !== null && total > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm">
          <div className="p-4 sm:p-5">
            <input type="search" value={query} onChange={e => setQuery(e.target.value)}
              placeholder={T(C.searchPh)} aria-label={T(C.searchPh)}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f4c81]/20 focus:border-[#0f4c81]" />
          </div>
          <div className="px-4 sm:px-5 pb-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <span className="text-[11px] font-bold text-slate-400 mr-1">{T(C.keywords)}</span>
            {[{ key: '', label: T(C.all) }, ...CHIPS.map(c => ({ key: c, label: c })), { key: '__video', label: T(C.videoChip) }].map(p => (
              <button key={p.key || 'all'} type="button" onClick={() => setChip(p.key)} aria-pressed={chip === p.key}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${chip === p.key ? 'bg-[#10294a] text-white border-[#10294a]' : 'bg-white text-slate-700 border-slate-200 hover:border-[#10294a]/50'}`}>
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Heading, count and shortlist filter */}
      <div id="candidates" className="scroll-mt-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
          {T(C.heading)} {items !== null && total > 0 && <span>({shown.length})</span>}
        </h2>
        {items !== null && total > 0 && (
          <button type="button" onClick={() => setOnlyShortlist(v => !v)} aria-pressed={onlyShortlist}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${onlyShortlist ? 'bg-[#10294a] text-white border-[#10294a]' : 'bg-white text-slate-700 border-slate-200 hover:border-[#10294a]/50'}`}>
            {T(C.shortlisted)} ({saved.filter(t => (items ?? []).some(i => i.token === t)).length})
          </button>
        )}
      </div>

      {items === null && !failed && <p className="text-sm text-slate-500">{T(C.loading)}</p>}
      {failed && <p className="text-sm text-rose-700">{T(C.error)}</p>}
      {items !== null && !failed && total === 0 && <p className="text-sm text-slate-500">{T(C.empty)}</p>}
      {items !== null && total > 0 && shown.length === 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <p className="text-sm text-slate-500">{onlyShortlist && saved.length === 0 ? T(C.noShortlist) : T(C.noMatch)}</p>
        </div>
      )}

      {/* Card grid */}
      {shown.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {shown.map(item => {
            const isSample = (item.ref ?? '').startsWith(SAMPLE_REF_PREFIX);
            const isSaved = saved.includes(item.token);
            const tags = tagsFor(item);
            const href = `/cv/${encodeURIComponent(item.token)}`;
            return (
              <article key={item.token}
                className="bg-white rounded-2xl border border-slate-200 hover:border-[#10294a]/40 p-4 sm:p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <Link href={href} aria-label={item.name ?? ''} className="shrink-0">
                    <div className="w-14 h-14 rounded-full border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center text-lg font-extrabold text-slate-500">
                      {item.photo ? <img src={item.photo} alt="" className="w-full h-full object-cover" /> : <DefaultAvatar />}
                    </div>
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="min-w-0">
                        <h3 className="text-base font-extrabold text-slate-900 truncate">
                          <Link href={href} className="hover:text-[#0f4c81]">{item.name ?? '—'}</Link>
                        </h3>
                        {(item.job || item.headline) && <div className="text-sm font-bold text-slate-800 mt-0.5">{item.job ?? item.headline}</div>}
                      </div>
                      <button type="button" onClick={() => toggleSaved(item.token)} aria-pressed={isSaved}
                        className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition ${isSaved ? 'bg-[#10294a] text-white border-[#10294a]' : 'bg-white text-slate-700 border-slate-200 hover:border-[#10294a]/50'}`}>
                        {isSaved ? <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" /> : <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />}
                        {isSaved ? T(C.shortlistedOne) : T(C.shortlist)}
                      </button>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                      {item.country && <strong className="text-slate-900">{item.country}</strong>}
                      {item.country && item.experience && <span aria-hidden="true" className="text-slate-300">•</span>}
                      {item.experience && <span>{expText(item.experience)}</span>}
                    </div>
                  </div>
                </div>

                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {tags.map(t => (
                      <span key={t} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 text-xs font-medium">{t}</span>
                    ))}
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <span className="flex flex-wrap items-center gap-1.5">
                    {(item.verification === 'checked' || (item.docs ?? 0) > 0)
                      ? <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">✓ {T(C.checked)}</span>
                      : <span className="text-[11px] font-semibold text-slate-500">{T(C.selfReported)}</span>}
                    {hasVideo(item) && (
                      <span className="px-2 py-0.5 rounded-md bg-slate-50 text-slate-700 border border-slate-300 text-[11px] font-semibold">{T(C.video)}</span>
                    )}
                  </span>
                  <Link href={href} className="px-3.5 py-2 rounded-xl bg-[#10294a] hover:bg-[#0c203a] text-white text-xs font-bold transition">
                    {T(C.viewCv)}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="space-y-1 pt-2">
        <p className="text-xs text-slate-500 leading-relaxed">{T(C.disclaimer)}</p>
        {hasSample && <p className="text-[11px] text-slate-400">{T(C.sampleNotice)}</p>}
      </div>
    </div>
  );
}

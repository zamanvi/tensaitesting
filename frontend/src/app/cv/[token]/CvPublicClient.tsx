'use client';
import { useLang } from '@/context/LanguageContext';
import { PUBLIC_API } from '@/lib/publicApi';
import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';

interface Item { key: string; label: string; value: string; type?: string; checked?: boolean }
interface Section { title: string; items: Item[] }
interface Dest { code: string; name: Copy; paper: string; hidden: string[] }
interface PublicCv {
  destinations?: Dest[];
  destinations_chosen?: boolean;
  photo?: string | null;
  ref: string | null;
  name: string | null;
  headline: string | null;
  summary: string | null;
  sections: Section[];
}
interface Contact { support_whatsapp?: string; cv_whatsapp?: string; cv_employer_whatsapp?: string; support_email?: string }

// Records whose reference starts with SAMPLE_REF_PREFIX are placeholder data for layout
// checks; they are removed from admin before go-live.
const SAMPLE_REF_PREFIX = 'SMP';

type Copy = { en: string; bn: string; ja: string };
const tr = (lang: string, v: Copy) => (lang === 'bn' ? v.bn : lang === 'ja' ? v.ja : v.en);

// Paper sizes the print layout supports. The country decides the starting size; the reader may change it.
const PAPERS: Record<string, { label: string; short: string; css: string; width: string }> = {
  a4: { label: 'A4 (210 × 297 mm)', short: 'A4', css: 'A4 portrait', width: 'max-w-5xl' },
  b5: { label: 'JIS B5 (182 × 257 mm)', short: 'JIS B5', css: '182mm 257mm', width: 'max-w-4xl' },
  letter: { label: 'US Letter (8.5 × 11 in)', short: 'US LETTER', css: 'letter portrait', width: 'max-w-5xl' },
  legal: { label: 'US Legal (8.5 × 14 in)', short: 'US LEGAL', css: 'legal portrait', width: 'max-w-5xl' },
  a5: { label: 'A5 (148 × 210 mm)', short: 'A5', css: 'A5 portrait', width: 'max-w-3xl' },
};
// Used only if the server sends no country list.
const FALLBACK_DEST: Dest = {
  code: 'global',
  name: { en: 'Euro / Global', bn: 'Euro / Global', ja: 'Euro / Global' },
  paper: 'a4',
  hidden: [],
};

const C = {
  ribbonSub: { en: 'Structured employer decision CV & practical proof', bn: 'এমপ্লয়ার ডিসিশন সিভি ও বাস্তব কাজের প্রমাণ', ja: '雇用主向け履歴書と実技の証明' },
  publicCv: { en: 'Public CV', bn: 'পাবলিক সিভি', ja: '公開履歴書' },
  standard: { en: 'CV format for:', bn: 'সিভি ফরম্যাট (দেশ):', ja: '対象国:' },
  omitted: { en: 'format: photo and age omitted', bn: 'ফরম্যাট: ছবি ও বয়স বাদ', ja: '形式: 写真と年齢は非表示' },
  back: { en: 'All candidates', bn: 'সব প্রার্থী', ja: '候補者一覧' },
  home: { en: 'Tensai home', bn: 'Tensai হোম', ja: 'Tensai ホーム' },
  share: { en: 'Share link', bn: 'লিংক শেয়ার', ja: 'リンクを共有' },
  shareDone: { en: 'Link copied', bn: 'লিংক কপি হয়েছে', ja: 'リンクをコピーしました' },
  docs: { en: 'Documents', bn: 'প্রমাণপত্র', ja: '証明書' },
  print: { en: 'Download / Print PDF', bn: 'ডাউনলোড / PDF প্রিন্ট', ja: 'ダウンロード / PDF印刷' },
  contact: { en: 'Contact via Tensai', bn: 'Tensai-র মাধ্যমে যোগাযোগ', ja: 'Tensaiに連絡' },
  contactFallback: { en: 'Contact Tensai and quote the reference number.', bn: 'Tensai-কে রেফারেন্স নম্বর জানিয়ে যোগাযোগ করুন।', ja: 'Tensaiに参照番号をお伝えください。' },
  sampleNotice: {
    en: 'This page contains sample data for layout checks. It will be removed before go-live.',
    bn: 'এই পাতায় লেআউট যাচাইয়ের জন্য নমুনা ডেটা আছে। লাইভ করার আগে সরিয়ে দেওয়া হবে।',
    ja: 'このページにはレイアウト確認用のサンプルデータがあります。公開前に削除します。',
  },
  sample: { en: 'Sample', bn: 'নমুনা', ja: 'サンプル' },
  samplePhoto: { en: 'Sample photo. Not a real photo.', bn: 'নমুনা ছবি। আসল ছবি নয়।', ja: 'サンプル写真。実際の写真ではありません。' },
  noPhoto: { en: 'No photo shared', bn: 'কোনো ছবি শেয়ার করা হয়নি', ja: '写真は共有されていません' },
  checkedBy: { en: 'Checked by Tensai', bn: 'Tensai যাচাই করেছে', ja: 'Tensaiが確認済み' },
  age: { en: 'Age', bn: 'বয়স', ja: '年齢' },
  ref: { en: 'ID', bn: 'আইডি', ja: 'ID' },
  inquiries: { en: 'Inquiries via Tensai Admin', bn: 'যোগাযোগ Tensai অ্যাডমিনের মাধ্যমে', ja: 'お問い合わせはTensai管理者へ' },
  summary: { en: 'Summary', bn: 'সারসংক্ষেপ', ja: '概要' },
  experience: { en: 'Experience', bn: 'অভিজ্ঞতা', ja: '職歴' },
  workNone: { en: 'Not shared yet.', bn: 'এখনো শেয়ার করা হয়নি।', ja: 'まだ共有されていません。' },
  checkedShort: { en: 'Checked', bn: 'যাচাইকৃত', ja: '確認済み' },
  selfReported: { en: 'Self-reported', bn: 'নিজে জানিয়েছেন', ja: '本人申告' },
  education: { en: 'Education', bn: 'শিক্ষা', ja: '学歴' },
  coreSkills: { en: 'Core skills', bn: 'কোর স্কিল', ja: '主なスキル' },
  languages: { en: 'Languages', bn: 'ভাষা', ja: '言語' },
  training: { en: 'Training & certificates', bn: 'প্রশিক্ষণ ও সার্টিফিকেট', ja: '研修・資格' },
  personal: { en: 'Personal brand', bn: 'ব্যক্তিগত পরিচিতি', ja: '自己紹介' },
  availability: { en: 'Available from', bn: 'কবে থেকে কাজ শুরু', ja: '勤務開始可能時期' },
  countryInterest: { en: 'Country of interest', bn: 'আগ্রহী দেশ', ja: '希望国' },
  licence: { en: 'Licence', bn: 'লাইসেন্স', ja: '免許' },
  district: { en: 'Home district', bn: 'জেলা', ja: '出身地' },
  verifyLine: { en: 'Work and education details are self-reported unless marked as checked.', bn: 'চেক করা না হলে কাজ ও শিক্ষার তথ্য নিজে জানানো হিসেবে থাকে।', ja: '確認済みと表示されない限り、職歴・学歴は本人申告です。' },
  qrLabel: { en: 'Scan to verify live CV status on Tensai', bn: 'লাইভ সিভির অবস্থা যাচাই করতে স্ক্যান করুন', ja: 'スキャンしてTensaiで最新状況を確認' },
  qrPending: { en: 'QR code added after approval', bn: 'অনুমোদনের পর QR কোড যুক্ত হবে', ja: '承認後にQRコードを追加' },
  foot: {
    en: 'Tensai acts as a consultancy and technology intermediary. No job or visa guarantee; processing handled via licensed partner agencies.',
    bn: 'Tensai একটি পরামর্শদাতা ও প্রযুক্তি মধ্যস্থতাকারী। চাকরি বা ভিসার গ্যারান্টি নেই; লাইসেন্সপ্রাপ্ত পার্টনার এজেন্সির মাধ্যমে প্রসেসিং হয়।',
    ja: 'Tensaiは相談・技術の仲介者です。就職やビザを保証しません。手続きは認可を受けた提携機関が行います。',
  },
  videoEyebrow: { en: 'Approved practical proof, not a social feed', bn: 'অনুমোদিত কাজের প্রমাণ, সোশ্যাল ফিড নয়', ja: '承認済みの実技の証明（SNSフィードではありません）' },
  videoTitle: { en: 'Practical work experience videos', bn: 'বাস্তব কাজের ভিডিও', ja: '実技の動画' },
  videoNone: { en: 'No practical video added yet.', bn: 'এখনো কোনো বাস্তব কাজের ভিডিও যোগ করা হয়নি।', ja: 'まだ実技動画は追加されていません。' },
  videoSample: { en: 'Sample video placeholder. Not a real recording.', bn: 'নমুনা ভিডিও স্থান। আসল রেকর্ডিং নয়।', ja: 'サンプル動画の枠。実際の録画ではありません。' },
  loading: { en: 'Loading…', bn: 'লোড হচ্ছে…', ja: '読み込み中…' },
  goneTitle: { en: 'This CV link is not available', bn: 'এই সিভির লিংকটি পাওয়া যাচ্ছে না', ja: 'このCVリンクは利用できません' },
  goneBody: {
    en: 'The link may have been switched off. Please ask the person who sent it to you.',
    bn: 'লিংকটি বন্ধ করে দেওয়া হয়ে থাকতে পারে। যিনি পাঠিয়েছেন তাঁকে জিজ্ঞাসা করুন।',
    ja: 'リンクが無効になった可能性があります。送信者にお問い合わせください。',
  },
};

// This page is the employer-facing CV. Visibility switching and video placement are
// staff and candidate controls, so they are not offered to public visitors.
export default function CvPublicClient({ token }: { token: string }) {
  const { lang, toggle } = useLang();
  const T = (v: Copy) => tr(lang, v);

  const [cv, setCv] = useState<PublicCv | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'gone'>('loading');
  const [contact, setContact] = useState<Contact>({});
  const [destCode, setDestCode] = useState<string | null>(null);
  const [shared, setShared] = useState(false);
  // One short code per visit. It goes into the WhatsApp message and is logged when Contact is
  // tapped, so staff can find which CV the message is about without asking the employer.
  const [inquiryCode] = useState(() => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join(''));
  const [qrSrc, setQrSrc] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    fetch(`${PUBLIC_API}/public/cv/${encodeURIComponent(token)}`, { cache: 'no-store' })
      .then(async r => {
        if (!live) return;
        if (!r.ok) { setState('gone'); return; }
        setCv(await r.json());
        setState('ok');
      })
      .catch(() => { if (live) setState('gone'); });

    fetch(`${PUBLIC_API}/settings/public`)
      .then(r => (r.ok ? r.json() : {}))
      .then(s => { if (live) setContact(s); })
      .catch(() => {});

    return () => { live = false; };
  }, [token]);

  // The country whose format is shown now (first chosen country until the reader picks another).
  const dests = cv?.destinations?.length ? cv.destinations : [FALLBACK_DEST];
  const dest = dests.find(d => d.code === destCode) ?? dests[0];
  const hidden = useMemo(() => new Set(dest.hidden), [dest]);

  // Every answer by key, so the layout can place each one where it belongs.
  // Items the country's format leaves out are not placed at all.
  const byKey = useMemo(() => {
    const map: Record<string, string> = {};
    // Dropdown answers are stored as "English / বাংলা"; show the half that matches the language.
    const bilingual = ['education', 'available_from', 'gender', 'has_passport', 'job_category'];
    const half = (v: string) => {
      const parts = v.split(' / ');
      return parts.length === 2 ? (lang === 'bn' ? parts[1] : parts[0]) : v;
    };
    cv?.sections.forEach(s => s.items.forEach(i => { if (!hidden.has(i.key)) map[i.key] = bilingual.includes(i.key) ? half(i.value) : i.value; }));
    return map;
  }, [cv, lang, hidden]);

  // Which answers staff have checked (only the verifiable answers can be checked).
  const byChecked = useMemo(() => {
    const map: Record<string, boolean> = {};
    cv?.sections.forEach(s => s.items.forEach(i => { map[i.key] = !!i.checked; }));
    return map;
  }, [cv]);

  const lines = (v?: string) => (v ?? '').split(/\n+/).map(s => s.trim()).filter(Boolean);
  const list = (v?: string) => (v ?? '').split(/[,\n،]+/).map(s => s.trim()).filter(Boolean);

  // First-glance strengths under the role: experience, language tests and start date.
  const highlights = [
    byKey.experience,
    ...Array.from(new Set((byKey.languages ?? '').match(/JLPT\s?N[1-5]|JFT[-\s]?Basic(?:\s?A\d)?/gi) ?? [])).slice(0, 2),
    byKey.available_from ? `${T(C.availability)}: ${byKey.available_from}` : '',
  ].filter(Boolean) as string[];

  const paper = PAPERS[dest.paper] ?? PAPERS.a4;
  const destName = tr(lang, dest.name);
  const std = { label: `${destName} — ${paper.label}`, short: paper.short, css: paper.css, width: paper.width, photo: !hidden.has('photo') };
  const chosenNames = cv?.destinations_chosen ? (cv.destinations ?? []).map(d => tr(lang, d.name)).join(', ') : '';
  const isSample = (cv?.ref ?? '').startsWith(SAMPLE_REF_PREFIX);
  const wa = (contact.cv_employer_whatsapp || contact.cv_whatsapp || contact.support_whatsapp || '').replace(/\D+/g, '');
  const cvUrl = typeof window !== 'undefined' ? window.location.href : '';
  const langName = lang === 'ja' ? '日本語' : lang === 'bn' ? 'বাংলা' : 'English';
  const dash = (v?: string) => v || '—';
  const tick = (key: string) => byChecked[key]
    ? <span title={T(C.checkedBy)} className="ml-1.5 normal-case tracking-normal px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">✓ {T(C.checkedShort)}</span>
    : null;
  const pillFor = (checked: boolean) => checked
    ? <span className="shrink-0 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">✓ {T(C.checkedBy)}</span>
    : <span className="shrink-0 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">• {T(C.selfReported)}</span>;

  // Live verification QR: encodes this CV's public link, so a scan opens the current status.
  useEffect(() => {
    if (state !== 'ok' || !cvUrl) return;
    let live = true;
    QRCode.toDataURL(cvUrl, { margin: 1, width: 112, errorCorrectionLevel: 'M' })
      .then(src => { if (live) setQrSrc(src); })
      .catch(() => { if (live) setQrSrc(null); });
    return () => { live = false; };
  }, [state, cvUrl]);

  const logInquiry = () => {
    try {
      fetch(`${PUBLIC_API}/public/cv/${encodeURIComponent(token)}/inquiry`, {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ code: inquiryCode, lang, format: dest.code }).toString(),
      }).catch(() => {});
    } catch { /* the WhatsApp message still carries the CV ID */ }
  };
  const waText = [
    `Hello Tensai, I want to know more about CV ${cv?.ref ?? ''}${cv?.headline ? ` (${cv.headline})` : ''}.`,
    `CV link: ${cvUrl}`,
    `Inquiry code: ${inquiryCode}`,
    'My name and company: ',
  ].join('\n');

  const onShare = () => {
    if (!cvUrl) return;
    navigator.clipboard?.writeText(cvUrl).catch(() => {});
    setShared(true);
    setTimeout(() => setShared(false), 2500);
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a]">
      {/* Print sizing for the chosen country standard (only the CV sheet prints) */}
      <style>{`@media print { @page { size: ${std.css}; margin: 7mm; } .no-print, .print\\:hidden { display: none !important; } body { background: #fff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; } .print-sheet { box-shadow: none !important; border-radius: 0 !important; } }`}</style>

      <header className="no-print bg-white/95 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <a href="/" aria-label={T(C.home)} title={T(C.home)} className="flex items-center gap-3 hover:opacity-90 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#0f4c81] shrink-0 text-white font-extrabold text-lg flex items-center justify-center shadow-sm">T</div>
            <div>
              <div className="text-sm sm:text-base font-extrabold tracking-tight text-[#092c4c] leading-none">
                TENSAI MOBILITY <span className="text-[#0f4c81]">• CANDIDATE PROFILE</span>
              </div>
              <div className="text-[11px] font-semibold text-slate-500 mt-1">{T(C.ribbonSub)}</div>
            </div>
          </a>
          <div className="flex items-center gap-2 sm:gap-3">
            {state === 'ok' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                {T(C.publicCv)}
              </span>
            )}
            <button type="button" onClick={toggle}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700">
              {langName}
            </button>
          </div>
        </div>
      </header>

      {state === 'ok' && (
        <div className="no-print bg-slate-50 border-b border-slate-200/90 px-4 sm:px-6 py-2.5">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center gap-2">
            <a href="/mobility"
              className="px-3 py-2 rounded-xl text-xs font-bold text-[#0f4c81] hover:bg-white border border-transparent hover:border-slate-200">
              ← {T(C.back)}
            </a>
            {dests.length > 1 && (
              <label className="flex items-center gap-1.5 bg-white border border-[#0f4c81]/30 rounded-xl px-3 py-1.5">
                <span className="text-xs font-semibold text-slate-500">{T(C.standard)}</span>
                <select value={dest.code} onChange={e => { setDestCode(e.target.value); }}
                  className="text-xs font-extrabold text-[#092c4c] bg-transparent focus:outline-none cursor-pointer">
                  {dests.map(d => <option key={d.code} value={d.code}>{tr(lang, d.name)}</option>)}
                </select>
              </label>
            )}
            <button type="button" onClick={onShare}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs font-bold">
              {shared ? T(C.shareDone) : T(C.share)}
            </button>
            <button type="button" onClick={() => window.print()}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs font-bold">
              {T(C.print)} ({std.short})
            </button>
            {wa ? (
              <a href={`https://wa.me/${wa}?text=${encodeURIComponent(waText)}`}
                onClick={logInquiry}
                target="_blank" rel="noopener noreferrer"
                className="px-4 py-2 rounded-xl bg-[#0f4c81] hover:bg-[#0c3b64] text-white text-xs font-bold">
                {T(C.contact)}
              </a>
            ) : (
              <span className="text-xs text-slate-600">{T(C.contactFallback)}</span>
            )}
          </div>
        </div>
      )}

      <main className={`${state === 'ok' ? std.width : 'max-w-4xl'} mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6`}>
        {state === 'loading' && <p className="text-sm text-slate-500">{T(C.loading)}</p>}

        {state === 'gone' && (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
            <p className="text-base font-semibold text-slate-900">{T(C.goneTitle)}</p>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">{T(C.goneBody)}</p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <a href="/mobility" className="px-4 py-2 rounded-xl bg-[#0f4c81] hover:bg-[#0c3b64] text-white text-xs font-bold">{T(C.back)}</a>
              <a href="/" className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs font-bold">{T(C.home)}</a>
            </div>
          </div>
        )}

        {state === 'ok' && cv && (
          <>
            <div className="no-print flex items-center justify-between px-1 text-xs">
              <span className="px-2.5 py-1 rounded-lg bg-[#092c4c] text-white font-mono text-[11px] font-bold">{std.label}</span>
              <span className="text-[11px] text-slate-400 font-semibold">{std.short}</span>
            </div>

            <article className="print-sheet bg-white rounded-2xl border border-slate-300/90 shadow-lg overflow-hidden">
              <div className="grid grid-cols-1 md:grid-cols-12 print:grid-cols-12">
                {/* Left sidebar */}
                <aside className="order-2 md:order-1 print:order-1 md:col-span-4 print:col-span-4 bg-slate-100/90 border-t md:border-t-0 md:border-r print:border-t-0 print:border-r border-slate-200/90 flex print:bg-slate-100">
                  <div className="w-2.5 bg-[#092c4c] shrink-0" />
                  <div className="flex-1 p-5 sm:p-6 space-y-5">
                    {std.photo && (
                      <div className="hidden md:flex print:flex flex-col items-center text-center pt-1 pb-2 border-b border-slate-200/90">
                        <div className="w-28 h-28 rounded-full p-1 bg-white border-2 border-[#0f4c81] shadow-sm flex items-center justify-center text-[11px] text-slate-500 text-center">
                          {cv.photo ? <img src={cv.photo} alt="" className="w-full h-full rounded-full object-cover" /> : (isSample ? T(C.samplePhoto) : T(C.noPhoto))}
                        </div>
                      </div>
                    )}

                    {!std.photo && (
                      <div className="text-center text-[10px] text-slate-500 font-semibold pb-2 border-b border-slate-200/90">
                        {destName} {T(C.omitted)}
                      </div>
                    )}

                    {byKey.summary && (
                      <section className="space-y-1.5">
                        <h2 className="text-[11px] font-extrabold uppercase tracking-widest text-[#092c4c]">{T(C.personal)}</h2>
                        <p className="text-xs text-slate-700 leading-relaxed">{byKey.summary}</p>
                      </section>
                    )}

                    {list(byKey.skills).length > 0 && (
                      <section className="pt-3 border-t border-slate-200/90 space-y-2">
                        <h2 className="text-[11px] font-extrabold uppercase tracking-widest text-[#092c4c]">{T(C.coreSkills)}{tick('skills')}</h2>
                        <ul className="space-y-1 text-xs text-slate-700 font-medium">
                          {list(byKey.skills).map(s => (
                            <li key={s} className="flex items-start gap-2"><span className="text-[#0f4c81] font-bold">•</span><span>{s}</span></li>
                          ))}
                        </ul>
                      </section>
                    )}

                    {byKey.languages && (
                      <section className="pt-3 border-t border-slate-200/90 space-y-2">
                        <h2 className="text-[11px] font-extrabold uppercase tracking-widest text-[#092c4c]">{T(C.languages)}{tick('languages')}</h2>
                        <ul className="space-y-1 text-xs text-slate-700">
                          {list(byKey.languages).map(s => (
                            <li key={s} className="bg-white/80 px-2.5 py-1.5 rounded-lg border border-slate-200/80">{s}</li>
                          ))}
                        </ul>
                      </section>
                    )}

                    {byKey.training && (
                      <section className="pt-3 border-t border-slate-200/90 space-y-2">
                        <h2 className="text-[11px] font-extrabold uppercase tracking-widest text-[#092c4c]">{T(C.training)}{tick('training')}</h2>
                        <ul className="space-y-1.5 text-xs text-slate-700">
                          {lines(byKey.training).map((s, i) => (
                            <li key={i} className="bg-white/80 px-2.5 py-2 rounded-lg border border-slate-200/80">{s}</li>
                          ))}
                        </ul>
                      </section>
                    )}

                    <div className="space-y-1.5 text-xs text-slate-600 pt-3 border-t border-slate-200/90">
                      {byKey.available_from && <p><span className="text-slate-500">{T(C.availability)}:</span> {byKey.available_from}</p>}
                      {chosenNames && <p><span className="text-slate-500">{T(C.countryInterest)}:</span> {chosenNames}</p>}
                      {byKey.licence_type && <p><span className="text-slate-500">{T(C.licence)}:</span> {byKey.licence_type}{tick('licence_type')}</p>}
                      {byKey.district && <p><span className="text-slate-500">{T(C.district)}:</span> {byKey.district}</p>}
                    </div>
                  </div>
                </aside>

                {/* Right main column */}
                <div className="order-1 md:order-2 print:order-2 md:col-span-8 print:col-span-8 bg-white p-6 sm:p-8 flex flex-col justify-between gap-6">
                  <div className="space-y-6">
                    <header className="rounded-2xl bg-slate-50/90 border border-slate-200/80 p-5 space-y-1.5">
                      {std.photo && cv.photo && (
                        <img src={cv.photo} alt="" className="md:hidden print:hidden w-16 h-16 rounded-full border-2 border-[#0f4c81] object-cover mb-1" />
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 uppercase">{dash(cv.name ?? undefined)}</h1>
                        <span className="px-2 py-0.5 rounded bg-slate-200/80 text-slate-700 font-mono text-[10px] font-bold">{std.short}</span>
                      </div>
                      {cv.headline && <div className="text-sm sm:text-base font-bold text-[#0f4c81]">{cv.headline}</div>}
                      {highlights.length > 0 && (
                        <div className="text-xs sm:text-sm font-semibold text-slate-600">{highlights.join(' • ')}</div>
                      )}
                      <div className="pt-2 mt-2 border-t border-slate-200/80 text-[11px] sm:text-xs font-semibold text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1">
                        {byKey.district && <span>{byKey.district}</span>}
                        {byKey.district && cv.ref && <span>•</span>}
                        {cv.ref && <span className="font-mono text-slate-700">{T(C.ref)}: {cv.ref}</span>}
                        {byKey.age && (
                          <>
                            <span>•</span>
                            <span>{T(C.age)}: {byKey.age}{tick('age')}</span>
                          </>
                        )}
                        <span>•</span>
                        <span className="text-[#0f4c81]">{T(C.inquiries)}</span>
                      </div>
                    </header>

                    {cv.summary && (
                      <section className="space-y-2">
                        <h2 className="text-xs font-extrabold uppercase tracking-widest text-[#092c4c] border-b-2 border-[#0f4c81]/20 pb-1.5">{T(C.summary)}</h2>
                        <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed">{cv.summary}</p>
                      </section>
                    )}

                    <section className="space-y-3">
                      <h2 className="text-xs font-extrabold uppercase tracking-widest text-[#092c4c] border-b-2 border-[#0f4c81]/20 pb-1.5 flex flex-wrap items-center justify-between gap-2">
                        <span>{T(C.experience)}</span>{pillFor(!!byChecked.work_summary)}
                      </h2>
                      {lines(byKey.work_summary).length === 0 ? (
                        <p className="text-sm text-slate-500">{T(C.workNone)}</p>
                      ) : (
                        lines(byKey.work_summary).map((line, i) => (
                          <div key={i} className="rounded-xl border border-slate-200 bg-white p-4 relative overflow-hidden">
                            <div className="absolute left-0 top-0 bottom-0 w-1 bg-[#092c4c]" />
                            <div className="pl-2 space-y-1.5">
                              <p className="text-xs sm:text-sm font-bold text-slate-900 leading-relaxed">{line}</p>
                            </div>
                          </div>
                        ))
                      )}
                      <p className="text-[11px] text-slate-400">{T(C.verifyLine)}</p>
                    </section>

                    {byKey.education && (
                      <section className="space-y-3">
                        <h2 className="text-xs font-extrabold uppercase tracking-widest text-[#092c4c] border-b-2 border-[#0f4c81]/20 pb-1.5 flex flex-wrap items-center justify-between gap-2">
                          <span>{T(C.education)}</span>{pillFor(!!byChecked.education)}
                        </h2>
                        {lines(byKey.education).map((line, i) => (
                          <div key={i} className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 flex flex-wrap items-center justify-between gap-2">
                            <div className="text-xs sm:text-sm font-extrabold text-slate-900">{line}</div>
                          </div>
                        ))}
                      </section>
                    )}
                  </div>

                  {/* Footer with verification QR slot */}
                  <footer className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1 flex-1 min-w-[14rem] max-w-md">
                      <div className="text-[11px] font-extrabold text-slate-800">TENSAI — Structured Mobility Profile</div>
                      <p className="text-[10px] text-slate-500 leading-relaxed">{T(C.foot)}</p>
                    </div>
                    <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl p-2.5 min-w-0 max-w-full sm:max-w-[20rem]">
                      <div className="w-14 h-14 bg-white p-1 rounded-lg border border-slate-200 flex items-center justify-center shrink-0">
                        {qrSrc ? (
                          <img src={qrSrc} alt="" className="w-full h-full" />
                        ) : (
                          <span className="text-[8px] text-slate-400">QR</span>
                        )}
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-[10px] font-extrabold text-slate-800 leading-tight">{T(C.qrLabel)}</div>
                        <div className="text-[9px] font-mono text-[#0f4c81] break-all">{cvUrl.replace(/^https?:\/\//, '')}</div>
                      </div>
                    </div>
                  </footer>
                </div>
              </div>
            </article>

            {/* Practical video proof sits outside the printable sheet */}
            <section className="no-print bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-sm space-y-4 overflow-hidden">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0f4c81]">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  {T(C.videoEyebrow)}
                </div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900">{T(C.videoTitle)}</h2>
              </div>
              <div className="w-full aspect-video rounded-xl bg-slate-900 flex items-center justify-center p-4 text-center text-xs sm:text-sm text-slate-300">
                {isSample ? T(C.videoSample) : T(C.videoNone)}
              </div>
            </section>

            <div className="no-print space-y-1">
              <p className="text-xs text-slate-500 leading-relaxed">{T(C.foot)}</p>
              {isSample && <p className="text-[11px] text-slate-400">{T(C.sampleNotice)}</p>}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

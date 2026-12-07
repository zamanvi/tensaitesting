'use client';
import { useLang } from '@/context/LanguageContext';
import { PUBLIC_API } from '@/lib/publicApi';
import { useEffect, useMemo, useState } from 'react';

interface Item { key: string; label: string; value: string; type?: string }
interface Section { title: string; items: Item[] }
interface PublicCv {
  ref: string | null;
  name: string | null;
  headline: string | null;
  summary: string | null;
  sections: Section[];
}
interface Contact { support_whatsapp?: string; cv_whatsapp?: string; support_email?: string }

// Records whose reference starts with SAMPLE_REF_PREFIX are placeholder data for layout
// checks; they are removed from admin before go-live.
const SAMPLE_REF_PREFIX = 'SMP';

type Copy = { en: string; bn: string; ja: string };
const tr = (lang: string, v: Copy) => (lang === 'bn' ? v.bn : lang === 'ja' ? v.ja : v.en);

const C = {
  ribbon: { en: 'Employer decision CV and practical proof', bn: 'এমপ্লয়ার ডিসিশন সিভি ও বাস্তব কাজের প্রমাণ', ja: '雇用主向け履歴書と実技の証明' },
  publicCv: { en: 'Public CV', bn: 'পাবলিক সিভি', ja: '公開履歴書' },
  sample: { en: 'Sample', bn: 'নমুনা', ja: 'サンプル' },
  checkedBadge: { en: 'Checked by Tensai', bn: 'Tensai যাচাই করেছে', ja: 'Tensaiが確認済み' },
  readyPill: { en: 'Public', bn: 'পাবলিক', ja: '公開中' },
  updated: { en: 'Updated', bn: 'হালনাগাদ', ja: '更新' },
  ref: { en: 'Ref', bn: 'রেফারেন্স', ja: '参照番号' },
  contactBtn: { en: 'Contact via Tensai', bn: 'Tensai-র মাধ্যমে যোগাযোগ', ja: 'Tensaiに連絡' },
  contactFallback: { en: 'Contact Tensai and quote the reference number.', bn: 'Tensai-কে রেফারেন্স নম্বর জানিয়ে যোগাযোগ করুন।', ja: 'Tensaiに参照番号をお伝えください。' },
  coordinated: { en: 'Coordinated via Tensai Admin & WhatsApp', bn: 'অ্যাডমিন প্যানেল ও হোয়াটসঅ্যাপের মাধ্যমে সমন্বয়', ja: '管理画面とWhatsAppで調整' },
  experience: { en: 'Experience', bn: 'কাজের অভিজ্ঞতা', ja: '経験' },
  languages: { en: 'Language level', bn: 'ভাষা দক্ষতা', ja: '言語レベル' },
  education: { en: 'Education / trade', bn: 'শিক্ষা / ট্রেড', ja: '学歴 / 職種' },
  location: { en: 'Home district', bn: 'জেলা', ja: '出身地' },
  noPhoto: { en: 'No photo shared', bn: 'কোনো ছবি শেয়ার করা হয়নি', ja: '写真は共有されていません' },
  samplePhoto: { en: 'Sample photo. Not a real photo.', bn: 'নমুনা ছবি। আসল ছবি নয়।', ja: 'サンプル写真。実際の写真ではありません。' },
  verifyTitle: { en: 'Verification summary', bn: 'ভেরিফিকেশন সামারি', ja: '確認の概要' },
  verifyProfile: { en: 'Profile checked by Tensai staff', bn: 'প্রোফাইল Tensai স্টাফ যাচাই করেছেন', ja: 'プロフィールはTensaiスタッフが確認' },
  verifyDetails: { en: 'Work and education details', bn: 'কাজ ও শিক্ষার তথ্য', ja: '職歴と学歴の情報' },
  checked: { en: 'Checked', bn: 'যাচাইকৃত', ja: '確認済み' },
  selfReported: { en: 'Self-reported', bn: 'নিজে জানিয়েছেন', ja: '本人申告' },
  verifyNote: {
    en: 'Work and education details are self-reported unless a later check marks them as confirmed.',
    bn: 'পরবর্তী যাচাইয়ে নিশ্চিত না হলে কাজ ও শিক্ষার তথ্য নিজে জানানো হিসেবে থাকে।',
    ja: '後の確認で確定されない限り、職歴と学歴の情報は本人申告のままです。',
  },
  coreSkills: { en: 'Core trade skills', bn: 'কোর ট্রেড স্কিল', ja: '主な職種スキル' },
  availableFrom: { en: 'Available from', bn: 'কবে থেকে কাজ শুরু করতে পারবেন', ja: '勤務開始可能時期' },
  countryInterest: { en: 'Country of interest', bn: 'আগ্রহী দেশ', ja: '希望国' },
  licence: { en: 'Licence', bn: 'লাইসেন্স', ja: '免許' },
  privacyTitle: { en: 'Candidate contact protected', bn: 'ক্যান্ডিডেটের যোগাযোগ সুরক্ষিত', ja: '候補者の連絡先は保護されています' },
  privacyBody: {
    en: 'Direct phone numbers and personal addresses are not shown. Use Contact via Tensai to start official coordination.',
    bn: 'সরাসরি ফোন নম্বর বা ব্যক্তিগত ঠিকানা দেখানো হয়নি। অফিসিয়াল সমন্বয় শুরু করতে Contact via Tensai বাটনে ক্লিক করুন।',
    ja: '電話番号や個人住所は表示していません。正式な調整を始めるにはTensaiへの連絡ボタンを使ってください。',
  },
  summary: { en: 'Summary', bn: 'সারসংক্ষেপ', ja: '概要' },
  workTitle: { en: 'Practical work experience', bn: 'বাস্তব কাজের অভিজ্ঞতা', ja: '実務経験' },
  workNone: { en: 'Not shared yet.', bn: 'এখনো শেয়ার করা হয়নি।', ja: 'まだ共有されていません。' },
  videoTitle: { en: 'Practical work video (approved proof)', bn: 'বাস্তব কাজের ভিডিও (অনুমোদিত প্রমাণ)', ja: '実技動画（承認済みの証明）' },
  videoSample: { en: 'Sample video placeholder. Not a real recording.', bn: 'নমুনা ভিডিও স্থান। আসল রেকর্ডিং নয়।', ja: 'サンプル動画の枠。実際の録画ではありません。' },
  videoNone: { en: 'No practical video added yet.', bn: 'এখনো কোনো বাস্তব কাজের ভিডিও যোগ করা হয়নি।', ja: 'まだ実技動画は追加されていません。' },
  videoBar: { en: 'No video file yet', bn: 'এখনো ভিডিও ফাইল নেই', ja: '動画ファイルはまだありません' },
  eduTitle: { en: 'Education and language readiness', bn: 'শিক্ষা ও ভাষা প্রস্তুতি', ja: '学歴と言語の準備' },
  academic: { en: 'Academic / trade', bn: 'শিক্ষা / ট্রেড', ja: '学歴 / 職種' },
  langProf: { en: 'Language proficiency', bn: 'ভাষা দক্ষতা', ja: '言語能力' },
  training: { en: 'Training', bn: 'প্রশিক্ষণ', ja: '研修' },
  contactBar: {
    en: 'Personal contact details stay hidden. Messages go to the Tensai admin panel.',
    bn: 'ব্যক্তিগত যোগাযোগের তথ্য গোপন থাকে। বার্তা Tensai-র অ্যাডমিন প্যানেলে যায়।',
    ja: '個人の連絡先は非公開です。メッセージはTensaiの管理画面に届きます。',
  },
  disclaimer: {
    en: 'Tensai is a consultancy and technology platform. We do not guarantee jobs or visas. Processing is handled by licensed partner agencies.',
    bn: 'Tensai একটি পরামর্শদাতা ও প্রযুক্তি প্ল্যাটফর্ম। চাকরি বা ভিসার নিশ্চয়তা দিই না। প্রসেসিং লাইসেন্সপ্রাপ্ত পার্টনার এজেন্সির মাধ্যমে হয়।',
    ja: 'Tensaiは相談・技術プラットフォームです。就職やビザを保証しません。手続きは認可を受けた提携機関が行います。',
  },
  print: { en: 'Print / Save PDF', bn: 'প্রিন্ট / PDF', ja: '印刷 / PDF保存' },
  loading: { en: 'Loading…', bn: 'লোড হচ্ছে…', ja: '読み込み中…' },
  goneTitle: { en: 'This CV link is not available', bn: 'এই সিভির লিংকটি পাওয়া যাচ্ছে না', ja: 'このCVリンクは利用できません' },
  goneBody: {
    en: 'The link may have been switched off. Please ask the person who sent it to you.',
    bn: 'লিংকটি বন্ধ করে দেওয়া হয়ে থাকতে পারে। যিনি পাঠিয়েছেন তাঁকে জিজ্ঞাসা করুন।',
    ja: 'リンクが無効になった可能性があります。送信者にお問い合わせください。',
  },
};

// The CV a staff member sends to an employer or partner. No sign-in and no candidate
// contact details: employers get in touch through Tensai, quoting the reference number.
// Layout follows the agreed prototype: dark ribbon, identity hero, four-tile snapshot,
// then a two-column body (left: photo, verification, skills, quick facts; right: summary,
// work, practical video, education and language).
export default function CvPublicClient({ token }: { token: string }) {
  const { lang, toggle } = useLang();
  const T = (v: Copy) => tr(lang, v);

  const [cv, setCv] = useState<PublicCv | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'gone'>('loading');
  const [contact, setContact] = useState<Contact>({});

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

  // Every answer by key, so the layout can place each one where it belongs.
  const byKey = useMemo(() => {
    const map: Record<string, string> = {};
    cv?.sections.forEach(s => s.items.forEach(i => { map[i.key] = i.value; }));
    return map;
  }, [cv]);

  const skills = useMemo(
    () => (byKey.skills ?? '').split(/[,\n،]+/).map(s => s.trim()).filter(Boolean),
    [byKey]
  );
  const workLines = useMemo(
    () => (byKey.work_summary ?? '').split('\n').map(s => s.trim()).filter(Boolean),
    [byKey]
  );

  const isSample = (cv?.ref ?? '').startsWith(SAMPLE_REF_PREFIX);
  const wa = (contact.cv_whatsapp || contact.support_whatsapp || '').replace(/\D+/g, '');
  const langName = lang === 'ja' ? '日本語' : lang === 'bn' ? 'বাংলা' : 'English';
  const dash = (v?: string) => v || '—';
  const pill = 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border';

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a]">
      {/* Dark ribbon, language and print controls */}
      <div className="bg-[#0f172a] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-extrabold tracking-wider text-sky-300">TENSAI MOBILITY</span>
            <span className="text-slate-500">•</span>
            <span className="text-slate-300 truncate">{T(C.ribbon)}</span>
          </div>
          <div className="flex items-center gap-2">
            {cv?.ref && (
              <span className="px-2.5 py-0.5 rounded-full bg-white/10 font-mono text-[11px]">{T(C.ref)}: {cv.ref}</span>
            )}
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold">{T(C.publicCv)}</span>
            <button type="button" onClick={toggle}
              className="print:hidden px-2.5 py-0.5 rounded-full border border-white/20 text-white hover:bg-white/10">
              {langName}
            </button>
            {state === 'ok' && (
              <button type="button" onClick={() => window.print()}
                className="print:hidden px-2.5 py-0.5 rounded-full border border-white/20 text-white hover:bg-white/10">
                {T(C.print)}
              </button>
            )}
          </div>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {state === 'loading' && <p className="text-sm text-slate-500">{T(C.loading)}</p>}

        {state === 'gone' && (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
            <p className="text-base font-semibold text-slate-900">{T(C.goneTitle)}</p>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">{T(C.goneBody)}</p>
          </div>
        )}

        {state === 'ok' && cv && (
          <article className="bg-white rounded-3xl border border-slate-200 shadow-md overflow-hidden">
            {/* Identity hero */}
            <div className="p-6 sm:p-8 border-b border-slate-200 bg-gradient-to-r from-white to-slate-50/80 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
                <div className="relative shrink-0">
                  <div aria-hidden="true" className="w-32 h-40 rounded-2xl border-2 border-slate-200 shadow-sm bg-slate-100 flex items-center justify-center p-2 text-center text-[11px] text-slate-500">
                    {isSample ? T(C.samplePhoto) : T(C.noPhoto)}
                  </div>
                  <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold shadow whitespace-nowrap">
                    ● {T(C.readyPill)}
                  </span>
                </div>

                <div className="space-y-2 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`${pill} bg-emerald-50 text-emerald-700 border-emerald-200`}>✓ {T(C.checkedBadge)}</span>
                    {cv.ref && <span className="px-2.5 py-0.5 rounded-full bg-[#f0f7ff] text-[#0f4c81] text-xs font-semibold">{T(C.ref)}: {cv.ref}</span>}
                    {isSample && <span className={`${pill} bg-amber-50 text-amber-800 border-amber-200`}>{T(C.sample)}</span>}
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">{dash(cv.name ?? undefined)}</h1>
                  {cv.headline && <div className="text-base font-bold text-[#0f4c81]">{cv.headline}</div>}
                  {cv.summary && <p className="text-sm text-slate-600 leading-relaxed pt-1">{cv.summary}</p>}
                </div>
              </div>

              <div className="w-full lg:w-auto flex flex-col items-stretch lg:items-end gap-2 shrink-0">
                {wa ? (
                  <a href={`https://wa.me/${wa}?text=${encodeURIComponent(`CV reference ${cv.ref ?? ''}`)}`}
                    target="_blank" rel="noopener noreferrer"
                    className="print:hidden px-6 py-3.5 rounded-2xl bg-[#0f4c81] hover:bg-[#0c3b64] text-white font-bold text-sm shadow-md text-center">
                    {T(C.contactBtn)}
                  </a>
                ) : (
                  <p className="text-sm text-slate-600 lg:text-right">{T(C.contactFallback)}</p>
                )}
                <div className="text-[11px] text-slate-500 text-center lg:text-right">{T(C.coordinated)}</div>
              </div>
            </div>

            {/* Four-tile snapshot */}
            <div className="grid grid-cols-2 lg:grid-cols-4 border-b border-slate-200 bg-slate-50/70">
              {([
                { label: C.experience, value: byKey.experience },
                { label: C.languages, value: byKey.languages },
                { label: C.education, value: byKey.education },
                { label: C.location, value: byKey.district },
              ] as { label: Copy; value?: string }[]).map((tile, idx) => (
                <div key={idx} className="p-4 sm:px-6 border-r border-b lg:border-b-0 border-slate-200">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{T(tile.label)}</div>
                  <div className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5">{dash(tile.value)}</div>
                </div>
              ))}
            </div>

            {/* Two-column body */}
            <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Left column */}
              <div className="lg:col-span-5 space-y-6">
                <div aria-hidden="true" className="rounded-2xl bg-slate-100 border border-slate-200 min-h-[200px] flex items-center justify-center p-4 text-center text-xs text-slate-500">
                  {isSample ? T(C.samplePhoto) : T(C.noPhoto)}
                </div>

                <div className="rounded-2xl border border-slate-200 p-5 bg-white space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-extrabold uppercase tracking-wide text-slate-900">{T(C.verifyTitle)}</h2>
                    <span className="text-[11px] font-semibold text-slate-400">Tensai</span>
                  </div>
                  <ul className="space-y-2">
                    <li className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
                      <span className="font-medium text-slate-700">{T(C.verifyProfile)}</span>
                      <span className={`${pill} bg-emerald-100 text-emerald-800 border-transparent`}>✓ {T(C.checked)}</span>
                    </li>
                    <li className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
                      <span className="font-medium text-slate-700">{T(C.verifyDetails)}</span>
                      <span className={`${pill} bg-amber-100 text-amber-800 border-transparent`}>• {T(C.selfReported)}</span>
                    </li>
                  </ul>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{T(C.verifyNote)}</p>
                </div>

                {skills.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 p-5 bg-white space-y-3">
                    <h2 className="text-sm font-extrabold uppercase tracking-wide text-slate-900">{T(C.coreSkills)}</h2>
                    <div className="flex flex-wrap gap-2">
                      {skills.map(s => (
                        <span key={s} className="px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-800">{s}</span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2 text-xs text-slate-600">
                  {byKey.available_from && (
                    <p><span className="text-slate-500">{T(C.availableFrom)}:</span> {byKey.available_from}</p>
                  )}
                  {byKey.target_country && (
                    <p><span className="text-slate-500">{T(C.countryInterest)}:</span> {byKey.target_country}</p>
                  )}
                  {byKey.licence_type && (
                    <p><span className="text-slate-500">{T(C.licence)}:</span> {byKey.licence_type}</p>
                  )}
                </div>

                <div className="rounded-2xl border border-[#bae0fd] bg-[#f0f7ff] p-4 text-xs text-[#092c4c] space-y-1.5">
                  <div className="font-extrabold">{T(C.privacyTitle)}</div>
                  <p className="text-slate-600 leading-relaxed">{T(C.privacyBody)}</p>
                </div>
              </div>

              {/* Right column */}
              <div className="lg:col-span-7 space-y-6">
                <div className="rounded-2xl border border-slate-200 p-5 sm:p-6 bg-white space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-extrabold text-slate-900">{T(C.workTitle)}</h2>
                    <span className="text-xs font-semibold text-slate-500">{dash(byKey.experience)}</span>
                  </div>

                  {workLines.length === 0 ? (
                    <p className="text-sm text-slate-500">{T(C.workNone)}</p>
                  ) : (
                    <div className="space-y-4">
                      {workLines.map((line, idx) => (
                        <div key={idx} className="pl-4 border-l-2 border-[#0f4c81] space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-slate-900 leading-relaxed">{line}</p>
                            <span className={`${pill} bg-amber-50 text-amber-800 border-amber-200`}>• {T(C.selfReported)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-6 pt-5 border-t border-slate-200">
                    <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                        <span className="text-xs sm:text-sm font-extrabold text-slate-900">{T(C.videoTitle)}</span>
                      </div>
                      <div className="rounded-xl bg-[#0f172a] border border-slate-800 min-h-[180px] flex items-center justify-center p-4 text-center text-xs text-slate-300">
                        {isSample ? T(C.videoSample) : T(C.videoNone)}
                      </div>
                      <div className="rounded-xl bg-slate-900/95 px-4 py-2.5 flex items-center justify-between gap-3 text-white text-xs">
                        <span className="font-mono text-[11px] text-slate-300">00:00 / --:--</span>
                        <span className="text-slate-400">{T(C.videoBar)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 p-5 sm:p-6 bg-white space-y-3">
                  <h2 className="text-base font-extrabold text-slate-900">{T(C.eduTitle)}</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] font-bold text-slate-400 uppercase">{T(C.academic)}</div>
                      <div className="font-bold text-slate-900 mt-1">{dash(byKey.education)}</div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] font-bold text-slate-400 uppercase">{T(C.langProf)}</div>
                      <div className="font-bold text-slate-900 mt-1">{dash(byKey.languages)}</div>
                    </div>
                  </div>
                  {byKey.training && (
                    <div className="text-sm text-slate-700 whitespace-pre-line">
                      <span className="text-xs font-bold text-slate-400 uppercase">{T(C.training)}: </span>
                      {byKey.training}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Contact bar */}
            <div className="mx-6 sm:mx-8 mb-6 rounded-xl bg-slate-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-sm text-slate-700">{T(C.contactBar)}</p>
              {contact.support_email && (
                <a href={`mailto:${contact.support_email}?subject=${encodeURIComponent(`CV reference ${cv.ref ?? ''}`)}`}
                  className="print:hidden inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-white">
                  {contact.support_email}
                </a>
              )}
            </div>

            {/* Compliance footer */}
            <div className="bg-slate-50 border-t border-slate-200 px-6 py-4 text-xs text-slate-500 leading-relaxed">
              {T(C.disclaimer)}
            </div>
          </article>
        )}
      </main>
    </div>
  );
}

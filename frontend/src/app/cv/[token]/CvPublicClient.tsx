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

// The CV a staff member sends to an employer or partner. No sign-in, no contact
// details of the candidate: employers get in touch through Tensai, quoting the
// reference number. Layout follows the agreed prototype: identity and badges on top,
// a stats strip, then two columns (left: photo, verification, skills, quick facts;
// right: summary, work, practical video, education and training).
export default function CvPublicClient({ token }: { token: string }) {
  const { lang, toggle } = useLang();
  const t = (en: string, ja: string, bn: string) => (lang === 'ja' ? ja : lang === 'bn' ? bn : en);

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

  const skills = useMemo(() => {
    const raw = byKey.skills ?? '';
    return raw.split(/[,\n،]+/).map(s => s.trim()).filter(Boolean);
  }, [byKey]);

  const isSample = (cv?.ref ?? '').startsWith(SAMPLE_REF_PREFIX);
  const wa = (contact.cv_whatsapp || contact.support_whatsapp || '').replace(/\D+/g, '');
  const langName = lang === 'ja' ? '日本語' : lang === 'bn' ? 'বাংলা' : 'English';
  const label = (v?: string) => v || '—';

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="print:hidden border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-slate-900">Tensai</p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={toggle}
              className="min-h-[36px] px-3 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50">
              {langName}
            </button>
            {state === 'ok' && (
              <button type="button" onClick={() => window.print()}
                className="min-h-[36px] px-3 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50">
                {t('Print / Save PDF', '印刷 / PDF保存', 'প্রিন্ট / PDF')}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-6">
        {state === 'loading' && (
          <p className="text-sm text-slate-500">{t('Loading…', '読み込み中…', 'লোড হচ্ছে…')}</p>
        )}

        {state === 'gone' && (
          <div className="rounded-xl border border-slate-200 px-6 py-12 text-center">
            <p className="text-base font-semibold text-slate-900">
              {t('This CV link is not available', 'このCVリンクは利用できません', 'এই সিভির লিংকটি পাওয়া যাচ্ছে না')}
            </p>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {t(
                'The link may have been switched off. Please ask the person who sent it to you.',
                'リンクが無効になった可能性があります。送信者にお問い合わせください。',
                'লিংকটি বন্ধ করে দেওয়া হয়ে থাকতে পারে। যিনি পাঠিয়েছেন তাঁকে জিজ্ঞাসা করুন।'
              )}
            </p>
          </div>
        )}

        {state === 'ok' && cv && (
          <>
            {/* Identity and badges */}
            <section className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold text-slate-900">{label(cv.name ?? undefined)}</h1>
                {cv.headline && <p className="text-sm text-slate-600 mt-1">{cv.headline}</p>}
                {cv.ref && <p className="text-xs text-slate-500 mt-1">{t('Ref', '参照番号', 'রেফারেন্স')}: {cv.ref}{isSample ? ` · ${t('Sample', 'サンプル', 'নমুনা')}` : ''}</p>}
                <div className="mt-2 flex flex-wrap gap-2">
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">{t('Public', '公開中', 'পাবলিক')}</span>
                  {isSample && (
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs text-amber-800">{t('Sample', 'サンプル', 'নমুনা')}</span>
                  )}
                </div>
              </div>
              {wa ? (
                <a href={`https://wa.me/${wa}?text=${encodeURIComponent(`CV reference ${cv.ref ?? ''}`)}`}
                  target="_blank" rel="noopener noreferrer"
                  className="print:hidden inline-flex items-center justify-center min-h-[44px] px-5 rounded-lg bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800">
                  {t('Contact via Tensai', 'Tensaiに連絡', 'Tensai-র মাধ্যমে যোগাযোগ')}
                </a>
              ) : (
                <p className="text-sm text-slate-600">
                  {t('Contact Tensai and quote the reference number.', 'Tensaiに参照番号をお伝えください。', 'Tensai-কে রেফারেন্স নম্বর জানিয়ে যোগাযোগ করুন।')}
                </p>
              )}
            </section>

            {/* Stats strip */}
            <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                [t('Experience', '経験', 'অভিজ্ঞতা'), byKey.experience],
                [t('Languages', '言語', 'ভাষা'), byKey.languages],
                [t('Education', '学歴', 'শিক্ষা'), byKey.education],
                [t('Home district', '出身地', 'জেলা'), byKey.district],
              ].map(([k, v]) => (
                <div key={String(k)} className="rounded-lg bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">{k}</p>
                  <p className="text-sm font-medium text-slate-900 mt-0.5">{label(v)}</p>
                </div>
              ))}
            </section>

            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
              {/* Left column: photo, verification, skills, quick facts */}
              <div className="space-y-6">
                <div aria-hidden="true" className="rounded-xl bg-slate-100 text-xs text-slate-500 flex items-center justify-center min-h-[160px] p-4 text-center">
                  {isSample
                    ? t('Sample photo. Not a real photo.', 'サンプル写真。実際の写真ではありません。', 'নমুনা ছবি। আসল ছবি নয়।')
                    : t('No photo shared', '写真は共有されていません', 'কোনো ছবি শেয়ার করা হয়নি')}
                </div>

                <div className="space-y-2">
                  <h2 className="text-sm font-semibold text-slate-900">{t('Verification', '確認状況', 'যাচাই')}</h2>
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs">
                    <span className="text-slate-700">{t('Profile checked by Tensai staff', 'Tensai スタッフが確認', 'Tensai স্টাফ প্রোফাইল যাচাই করেছেন')}</span>
                    <span className="text-emerald-800">{t('Checked', '確認済み', 'যাচাইকৃত')}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs">
                    <span className="text-slate-700">{t('Work and education details', '職歴と学歴', 'কাজ ও শিক্ষার তথ্য')}</span>
                    <span className="text-amber-800">{t('Self-reported', '本人申告', 'নিজে জানিয়েছেন')}</span>
                  </div>
                </div>

                {skills.length > 0 && (
                  <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-slate-900">{t('Core skills', '主なスキル', 'মূল দক্ষতা')}</h2>
                    <ul className="flex flex-wrap gap-2">
                      {skills.map(s => (
                        <li key={s} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">{s}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="space-y-2 text-xs text-slate-600">
                  {byKey.available_from && (
                    <p><span className="text-slate-500">{t('Available from', '開始可能時期', 'কবে থেকে কাজ শুরু করতে পারবেন')}:</span> {byKey.available_from}</p>
                  )}
                  {byKey.target_country && (
                    <p><span className="text-slate-500">{t('Country of interest', '希望国', 'আগ্রহী দেশ')}:</span> {byKey.target_country}</p>
                  )}
                  {byKey.licence_type && (
                    <p><span className="text-slate-500">{t('Licence', '免許', 'লাইসেন্স')}:</span> {byKey.licence_type}</p>
                  )}
                </div>
              </div>

              {/* Right column: CV body */}
              <div className="space-y-6">
                {cv.summary && (
                  <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-slate-900">{t('Summary', '概要', 'সারসংক্ষেপ')}</h2>
                    <p className="text-sm text-slate-700 leading-relaxed">{cv.summary}</p>
                  </div>
                )}

                <div className="space-y-2">
                  <h2 className="text-sm font-semibold text-slate-900">{t('Work experience', '職歴', 'কাজের অভিজ্ঞতা')}</h2>
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {byKey.work_summary || t('Not shared yet.', 'まだ共有されていません。', 'এখনো শেয়ার করা হয়নি।')}
                  </p>
                </div>

                <div className="space-y-2">
                  <h2 className="text-sm font-semibold text-slate-900">{t('Practical video', '実技動画', 'প্র্যাকটিক্যাল ভিডিও')}</h2>
                  <div className="rounded-xl bg-slate-100 text-xs text-slate-500 flex items-center justify-center min-h-[120px] p-4 text-center">
                    {isSample
                      ? t('Sample video placeholder. Not a real recording.', 'サンプル動画の枠。実際の録画ではありません。', 'নমুনা ভিডিও স্থান। আসল রেকর্ডিং নয়।')
                      : t('No practical video added yet.', '実技動画はまだありません。', 'এখনো কোনো প্র্যাকটিক্যাল ভিডিও যোগ করা হয়নি।')}
                  </div>
                </div>

                <div className="space-y-2">
                  <h2 className="text-sm font-semibold text-slate-900">{t('Education and training', '学歴と研修', 'শিক্ষা ও প্রশিক্ষণ')}</h2>
                  <p className="text-sm text-slate-700">{label(byKey.education)}</p>
                  {byKey.training && <p className="text-sm text-slate-700 whitespace-pre-line">{byKey.training}</p>}
                </div>
              </div>
            </div>

            <section className="rounded-xl bg-slate-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-sm text-slate-700">
                {t('Personal contact details stay hidden. Messages go to the Tensai admin panel.',
                  '個人の連絡先は非公開です。メッセージはTensaiの管理画面に届きます。',
                  'ব্যক্তিগত যোগাযোগের তথ্য গোপন থাকে। বার্তা Tensai-র অ্যাডমিন প্যানেলে যায়।')}
              </p>
              {contact.support_email && (
                <a href={`mailto:${contact.support_email}?subject=${encodeURIComponent(`CV reference ${cv.ref ?? ''}`)}`}
                  className="print:hidden inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-white">
                  {contact.support_email}
                </a>
              )}
            </section>

            <p className="text-xs text-slate-500 leading-relaxed">
              {t(
                'Tensai is a consultancy and technology platform. We do not guarantee jobs or visas. Processing is handled by licensed partner agencies.',
                'Tensaiは相談・技術プラットフォームです。就職やビザを保証しません。手続きは認可を受けた提携機関が行います。',
                'Tensai একটি পরামর্শদাতা ও প্রযুক্তি প্ল্যাটফর্ম। চাকরি বা ভিসার নিশ্চয়তা দিই না। প্রসেসিং লাইসেন্সপ্রাপ্ত পার্টনার এজেন্সির মাধ্যমে হয়।'
              )}
            </p>
          </>
        )}
      </main>
    </div>
  );
}

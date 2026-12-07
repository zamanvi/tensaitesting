'use client';
import { useLang } from '@/context/LanguageContext';
import { PUBLIC_API } from '@/lib/publicApi';
import { useEffect, useState } from 'react';

interface ProofItem { title: string; url: string; checked_at: string | null }
interface ProofsResponse { ref: string | null; items: ProofItem[] }

// Only links that staff have checked are listed here. Each link opens the document itself
// (kept in the candidate's own drive), so this page does not store or show the files.
export default function DocumentsClient({ token }: { token: string }) {
  const { lang } = useLang();
  const T = (v: { en: string; bn: string; ja: string }) => (lang === 'bn' ? v.bn : lang === 'ja' ? v.ja : v.en);
  const [data, setData] = useState<ProofsResponse | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'missing'>('loading');

  useEffect(() => {
    fetch(`${PUBLIC_API}/public/cv/${encodeURIComponent(token)}/proofs`, { cache: 'no-store' })
      .then(r => {
        if (!r.ok) throw new Error('not found');
        return r.json() as Promise<ProofsResponse>;
      })
      .then(d => { setData(d); setState('ok'); })
      .catch(() => setState('missing'));
  }, [token]);

  return (
    <main className="min-h-screen bg-[#f4f6f9] text-slate-900">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <a href={`/cv/${encodeURIComponent(token)}`} className="text-xs font-bold text-sky-800 hover:underline">
          ← {T({ en: 'Back to CV', bn: 'CV-তে ফিরুন', ja: 'CVに戻る' })}
        </a>

        <header className="space-y-1">
          <h1 className="text-2xl font-extrabold text-[#092c4c]">
            {T({ en: 'Documents', bn: 'প্রমাণপত্র', ja: '証明書' })}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {T({
              en: 'Certificates and letters that Tensai has checked for this candidate. Each link opens the original document.',
              bn: 'এই প্রার্থীর যেসব সার্টিফিকেট ও চিঠি Tensai যাচাই করেছে। প্রতিটি লিংক মূল নথি খোলে।',
              ja: 'Tensaiが確認済みの、この候補者の証明書と書類です。各リンクから原本を開けます。',
            })}
          </p>
        </header>

        {state === 'loading' && <p className="text-sm text-slate-500">{T({ en: 'Loading…', bn: 'লোড হচ্ছে…', ja: '読み込み中…' })}</p>}

        {state === 'missing' && (
          <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
            {T({ en: 'This page is not available.', bn: 'এই পাতাটি পাওয়া যাচ্ছে না।', ja: 'このページは利用できません。' })}
          </p>
        )}

        {state === 'ok' && data && data.items.length === 0 && (
          <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
            {T({
              en: 'No checked documents yet.',
              bn: 'এখনো কোনো যাচাই করা প্রমাণপত্র নেই।',
              ja: '確認済みの書類はまだありません。',
            })}
          </p>
        )}

        {state === 'ok' && data && data.items.length > 0 && (
          <ul className="space-y-3">
            {data.items.map((p, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">{p.title}</p>
                  {p.checked_at && (
                    <p className="text-[11px] text-slate-500">
                      {T({ en: 'Checked', bn: 'যাচাই হয়েছে', ja: '確認日' })}: {p.checked_at}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                    ✓ {T({ en: 'Checked by Tensai', bn: 'Tensai যাচাই করেছে', ja: 'Tensaiが確認済み' })}
                  </span>
                  <a href={p.url} target="_blank" rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-[#0f4c81] text-white text-xs font-bold hover:bg-[#092c4c]">
                    {T({ en: 'Open', bn: 'খুলুন', ja: '開く' })}
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}

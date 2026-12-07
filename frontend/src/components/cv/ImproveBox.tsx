'use client';
import { useLang } from '@/context/LanguageContext';
import api from '@/lib/api';
import { useState } from 'react';

// "Improve" for one text box. The AI only tidies what the person wrote; it never adds a
// fact. The suggestion is shown first, and nothing changes until the person taps Apply.
export default function ImproveBox({ fieldKey, text, disabled, onApply }: {
  fieldKey: string; text: string; disabled?: boolean; onApply: (value: string) => void;
}) {
  const { lang } = useLang();
  const t = (en: string, ja: string, bn: string) => (lang === 'ja' ? ja : lang === 'bn' ? bn : en);
  const [busy, setBusy] = useState(false);
  const [suggestion, setSuggestion] = useState('');
  const [msg, setMsg] = useState('');

  async function run() {
    setBusy(true); setMsg(''); setSuggestion('');
    try {
      const r = await api.post('/student/cv/improve', { field_key: fieldKey, text });
      setSuggestion(String(r.data?.suggestion ?? ''));
    } catch (e: unknown) {
      const m = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setMsg(m ?? t('Could not get a suggestion. Please try again.', '提案を取得できませんでした。', 'সাজেশন পাওয়া যায়নি। আবার চেষ্টা করুন।'));
    } finally { setBusy(false); }
  }

  return (
    <div className="mt-2 space-y-2">
      <button type="button" onClick={run} disabled={disabled || busy || text.trim().length < 8}
        className="inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-bold text-violet-800 hover:bg-violet-100 disabled:opacity-50">
        ✨ {busy ? t('Thinking…', '考え中…', 'ভাবছি…') : t('Improve my text', '文章を整える', 'লেখা গুছিয়ে দিন')}
      </button>
      {msg && <p role="alert" className="text-xs text-rose-700">{msg}</p>}
      {suggestion && (
        <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-3 space-y-2">
          <p className="text-xs font-bold text-violet-900">{t('Suggestion (check it, then apply)', '提案（確認して適用）', 'সাজেশন (দেখে নিয়ে প্রয়োগ করুন)')}</p>
          <p className="text-sm text-slate-800 whitespace-pre-line">{suggestion}</p>
          <p className="text-[11px] text-slate-500">{t('The AI only tidies your words. It never adds dates, jobs or certificates.', 'AIは文章を整えるだけで、日付・職歴・資格は追加しません。', 'AI শুধু আপনার লেখা গুছায়। নতুন তারিখ, কাজ বা সার্টিফিকেট যোগ করে না।')}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => { onApply(suggestion); setSuggestion(''); }}
              className="rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-bold text-white">{t('Apply', '適用', 'প্রয়োগ করুন')}</button>
            <button type="button" onClick={() => setSuggestion('')}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700">{t('Keep mine', '元のまま', 'আমার লেখাই থাক')}</button>
          </div>
        </div>
      )}
    </div>
  );
}

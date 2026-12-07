'use client';
import type { CvDestinationInfo, CvLang } from './cvTypes';

// Which countries the person wants their CV for. The answer is stored as codes separated by
// commas ("japan,usa"). The system, not the person, decides what each country shows.
export default function DestinationPicker({
  destinations, value, lang, disabled, onChange,
}: {
  destinations: CvDestinationInfo[];
  value: string;
  lang: CvLang;
  disabled?: boolean;
  onChange: (next: string) => void;
}) {
  const t = (en: string, ja: string, bn: string) => (lang === 'ja' ? ja : lang === 'bn' ? bn : en);
  const chosen = value.split(',').map(s => s.trim()).filter(Boolean);
  const nameOf = (d: CvDestinationInfo) => d.name[lang] || d.name.en;

  const toggle = (code: string) => {
    const next = chosen.includes(code) ? chosen.filter(c => c !== code) : [...chosen, code];
    onChange(next.join(','));
  };

  const picked = destinations.filter(d => chosen.includes(d.code));

  return (
    <div className="mt-1 space-y-2">
      <div className="flex flex-wrap gap-2">
        {destinations.map(d => {
          const on = chosen.includes(d.code);
          return (
            <button key={d.code} type="button" disabled={disabled} onClick={() => toggle(d.code)}
              aria-pressed={on}
              className={`px-3.5 py-2 rounded-xl border text-sm font-semibold transition-colors disabled:opacity-60 ${
                on ? 'border-[#0f4c81] bg-[#0f4c81] text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}>
              {on ? '✓ ' : ''}{nameOf(d)}
            </button>
          );
        })}
      </div>

      {picked.length > 0 && (
        <ul className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600 space-y-1">
          {picked.map(d => {
            const noPhoto = d.hidden.includes('photo');
            const noAge = d.hidden.includes('age');
            return (
              <li key={d.code}>
                <span className="font-semibold text-slate-800">{nameOf(d)}:</span>{' '}
                {noPhoto && noAge
                  ? t('photo and age are not shown', '写真と年齢は表示されません', 'ছবি ও বয়স দেখানো হয় না')
                  : noPhoto
                    ? t('photo is not shown', '写真は表示されません', 'ছবি দেখানো হয় না')
                    : noAge
                      ? t('age is not shown', '年齢は表示されません', 'বয়স দেখানো হয় না')
                      : t('photo and age are shown', '写真と年齢が表示されます', 'ছবি ও বয়স দেখানো হয়')}
              </li>
            );
          })}
          {picked.some(d => !d.hidden.includes('photo')) && picked.some(d => d.hidden.includes('photo')) && (
            <li className="pt-1 text-amber-800">
              {t(
                'You chose countries that show the photo and countries that do not. Anyone with your CV link can pick the format that shows it.',
                '写真を表示する国と表示しない国を選択しています。リンクを持つ人は、表示される形式を選べます。',
                'আপনি এমন দেশ বেছেছেন যেখানে ছবি দেখানো হয় এবং যেখানে হয় না। লিংক থাকলে যে কেউ ছবি দেখানো ফরম্যাট বেছে নিতে পারবে।',
              )}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

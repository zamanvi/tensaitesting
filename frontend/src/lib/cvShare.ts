import { PUBLIC_API } from '@/lib/publicApi';

// What an app shows when a CV link is shared (WhatsApp, Facebook ...). Built from the same
// public CV the page itself shows: short name, headline, photo (only if the chosen countries
// allow it) and a few bullet points. Never a phone number, e-mail or address.
export type ShareCv = { name: string; headline: string | null; photo: string | null; bullets: string[] };

type Item = { key: string; value: string };

export async function loadShareCv(token: string): Promise<ShareCv | null> {
  if (!/^[A-Za-z0-9]{32}$/.test(token)) return null;
  try {
    const res = await fetch(`${PUBLIC_API}/public/cv/${token}`, { cache: 'no-store', signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const cv = await res.json() as { name: string | null; headline: string | null; photo?: string | null; sections?: { items: Item[] }[] };
    if (!cv?.name) return null;

    const byKey: Record<string, string> = {};
    (cv.sections ?? []).forEach(s => s.items.forEach(i => { byKey[i.key] = (i.value ?? '').toString(); }));

    const exp = (byKey.experience ?? '').trim();
    const expText = /^\d{1,2}\s*\+?\s*(years?|yrs?)?$/i.test(exp) ? `${exp.match(/\d{1,2}/)![0]} yrs experience` : exp;
    const tests = Array.from(new Set((byKey.languages ?? '').match(/JLPT\s?N[1-5]|JFT[-\s]?Basic(?:\s?A\d)?/gi) ?? [])).slice(0, 2);
    const skills = (byKey.skills ?? '').split(/[,;\n]+/).map(s => s.trim()).filter(Boolean).slice(0, 3);
    const avail = (byKey.available_from ?? '').trim();

    const bullets = [expText, ...tests, ...skills, avail ? `Available: ${avail}` : ''].filter(Boolean);
    return {
      name: cv.name,
      headline: cv.headline,
      photo: cv.photo && /^https?:\/\//i.test(cv.photo) ? cv.photo : null,
      bullets,
    };
  } catch {
    return null;
  }
}

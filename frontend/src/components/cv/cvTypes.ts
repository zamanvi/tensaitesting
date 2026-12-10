// Shapes returned by GET /api/student/cv (see StudentCvController::payload).

export type CvLang = 'en' | 'bn' | 'ja';

export interface CvQuestion {
  key: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'select' | 'textarea' | 'email' | 'tel';
  options: string[];
  required: boolean;
  placeholder: string | null;
  hint: string | null;
  group: string;
  value?: string;   // present on interview.all: the current answer
}

export interface CvInterviewState {
  question: CvQuestion | null;
  answered: number;
  completed: number;   // answered + skipped
  total: number;
  skipped: string[];
  all: CvQuestion[];
}

export interface CvPreviewItem { key: string; label: string; value: string; type: string }
export interface CvPreviewSection { title: string; items: CvPreviewItem[] }
export interface CvPreviewData {
  name: string | null;
  headline: string | null;
  summary: string | null;
  sections: CvPreviewSection[];
  progress: number;
}

// A country the person can choose for their CV (list kept by staff).
export interface CvDestinationInfo {
  code: string;
  name: { en: string; bn: string; ja: string };
  paper: string;
  hidden: string[];
}

export interface CvState {
  destinations?: CvDestinationInfo[];
  enabled: boolean;
  paused: boolean;
  stage: 'filling' | 'review' | 'sent' | null;
  guidance?: { country_formats: string; document_checklist: string } | null;
  missing: string[];
  application: { id: number; application_code: string; progress: number; status: string } | null;
  interview: CvInterviewState | null;
  preview: CvPreviewData | null;
  assistant: { used: number; limit: number; remaining: number; summary_available: boolean; improve_available?: boolean } | null;
  // Proof links the person keeps in their own drive. checked_at is set when staff have checked the link.
  proofs?: { id: number; title: string; url: string; checked_at: string | null }[];
  // Shown when staff have put the CV on hold (text from CV Settings).
  hold_notice?: { en: string; bn: string; ja?: string } | null;
  // approved = staff sent it; public = the person chose to show it; live = actually listed now.
  visibility?: { approved: boolean; public: boolean; live: boolean } | null;
}

// Form labels and choices are stored as "English / বাংলা". Show the half that
// matches the language switch (Japanese falls back to English). Only ever used
// on labels and on choices from a list, never on what the person typed.
export function pickLang(text: string, lang: CvLang): string {
  const parts = text.split(' / ');
  if (parts.length < 2) return text;
  return lang === 'bn' ? parts.slice(1).join(' / ') : parts[0];
}

import { en, type Language, type TranslationKey } from './en';
import { te } from './te';
import { hi } from './hi';

const dictionaries: Record<Language, Record<TranslationKey, string>> = { en, te, hi };

export const LANGUAGES: { code: Language; label: string; native: string }[] = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
];

export function translate(lang: Language, key: TranslationKey, vars?: Record<string, string | number>): string {
  let text: string = dictionaries[lang]?.[key] ?? en[key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.split(`{${name}}`).join(String(value));
    }
  }
  return text;
}

export type { Language, TranslationKey };

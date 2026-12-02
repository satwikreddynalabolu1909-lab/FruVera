import { LayoutGrid } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import type { TranslationKey } from '@/i18n';
import type { Category } from '@/lib/types';

const catStyles: Record<string, { bg: string; emoji: string }> = {
  'fresh-juices': { bg: 'from-orange-400 to-amber-500', emoji: '🍹' },
  smoothies: { bg: 'from-rose-400 to-pink-500', emoji: '🥤' },
  'fruit-bowls': { bg: 'from-emerald-400 to-lime-500', emoji: '🥗' },
  'healthy-snacks': { bg: 'from-amber-400 to-orange-500', emoji: '🥜' },
  desserts: { bg: 'from-pink-400 to-rose-500', emoji: '🍨' },
  'special-combos': { bg: 'from-teal-400 to-emerald-500', emoji: '🎁' },
  candies: { bg: 'from-red-400 to-orange-500', emoji: '🍬' },
};

const nameKeys: Record<string, TranslationKey> = {
  'fresh-juices': 'cat_fresh_juices',
  smoothies: 'cat_smoothies',
  'fruit-bowls': 'cat_fruit_bowls',
  'healthy-snacks': 'cat_healthy_snacks',
  desserts: 'cat_desserts',
  'special-combos': 'cat_special_combos',
  candies: 'cat_candies',
};

interface CategoriesProps {
  categories: Category[];
  selectedSlug: string | null;
  onSelect: (slug: string | null) => void;
}

export function CategoryStrip({ categories, selectedSlug, onSelect }: CategoriesProps) {
  const { t } = useLanguage();

  const all: { slug: string | null; label: string; style: { bg: string; emoji: string } }[] = [
    {
      slug: null,
      label: t('cat_all'),
      style: { bg: 'from-neutral-600 to-neutral-800', emoji: '🍎' },
    },
    ...categories.map((c) => ({
      slug: c.slug,
      label: nameKeys[c.slug] ? t(nameKeys[c.slug]) : c.category_name,
      style: catStyles[c.slug] ?? { bg: 'from-emerald-400 to-emerald-600', emoji: '🍽️' },
    })),
  ];

  return (
    <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7">
      {all.map((c) => {
        const active = selectedSlug === c.slug;
        return (
          <button
            key={c.slug ?? 'all'}
            onClick={() => onSelect(c.slug)}
            className={`shrink-0 sm:shrink flex flex-col items-center gap-2 group ${active ? '' : ''}`}
          >
            <span
              className={`w-16 h-16 sm:w-full sm:aspect-square sm:max-w-28 rounded-2xl bg-gradient-to-br ${c.style.bg} flex items-center justify-center text-3xl shadow-sm group-hover:shadow-md group-hover:scale-105 transition-all duration-200 ${
                active ? 'ring-4 ring-emerald-200 scale-105' : ''
              }`}
            >
              {c.style.emoji}
            </span>
            <span
              className={`text-xs font-medium text-center leading-tight max-w-20 sm:max-w-none ${
                active ? 'text-emerald-700' : 'text-neutral-600'
              }`}
            >
              {c.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function CategoriesPageHeader() {
  const { t } = useLanguage();
  return (
    <div className="flex items-center gap-2">
      <LayoutGrid className="w-5 h-5 text-emerald-600" />
      <h2 className="text-xl font-bold text-neutral-900">{t('section_categories')}</h2>
    </div>
  );
}

import { useMemo } from 'react';
import { SearchX } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { Hero, DemoBanner } from '@/components/Hero';
import { CategoryStrip } from '@/components/CategoryStrip';
import { ProductCard, ProductCardSkeleton } from '@/components/ProductCard';
import type { Category, Product } from '@/lib/types';

interface HomePageProps {
  categories: Category[];
  products: Product[];
  loading: boolean;
  selectedCategory: string | null;
  onSelectCategory: (slug: string | null) => void;
  searchQuery: string;
  onAuthRequired: () => void;
}

export function HomePage({
  categories,
  products,
  loading,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onAuthRequired,
}: HomePageProps) {
  const { t } = useLanguage();

  const filtered = useMemo(() => {
    let list = products;
    if (selectedCategory) list = list.filter((p) => p.category_id === categories.find((c) => c.slug === selectedCategory)?.id);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.product_name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      );
    }
    return list;
  }, [products, categories, selectedCategory, searchQuery]);

  const popular = useMemo(
    () => (selectedCategory || searchQuery ? filtered : filtered.filter((p) => p.is_featured)).slice(0, 8),
    [filtered, selectedCategory, searchQuery]
  );
  const bestSellers = useMemo(() => [...filtered].reverse().slice(0, 8), [filtered]);
  const recommended = useMemo(() => filtered.filter((p) => p.is_available).slice(4, 12), [filtered]);
  const offers = useMemo(() => filtered.filter((p) => Number(p.price) >= 199 && p.is_available).slice(0, 8), [filtered]);

  const searching = searchQuery.trim().length > 0;

  return (
    <main className="pb-24 md:pb-12">
      {!searching && !selectedCategory && <Hero onOrderNow={() => onSelectCategory(null)} />}
      {!searching && <DemoBanner />}

      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {!searching && (
          <section className="py-8">
            <h2 className="text-xl font-bold text-neutral-900 mb-5">{t('section_categories')}</h2>
            <CategoryStrip categories={categories} selectedSlug={selectedCategory} onSelect={onSelectCategory} />
          </section>
        )}

        {searching && (
          <section className="pt-6">
            <h2 className="text-lg font-semibold text-neutral-800">
              {filtered.length} {t('see_all').toLowerCase()} “{searchQuery}”
            </h2>
          </section>
        )}

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 py-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 flex flex-col items-center text-center">
            <SearchX className="w-12 h-12 text-neutral-300" />
            <p className="mt-4 text-neutral-500">{t('cart_empty_hint')}</p>
          </div>
        ) : (
          <>
            {!searching && !selectedCategory && (
              <Section title={t('section_popular')} products={popular} onAuthRequired={onAuthRequired} />
            )}
            <Section title={searching ? t('nav_categories') : t('section_best')} products={searching ? filtered : bestSellers} onAuthRequired={onAuthRequired} />
            {!searching && !selectedCategory && (
              <>
                <Section title={t('section_recommended')} products={recommended} onAuthRequired={onAuthRequired} />
                <Section title={t('section_offers')} products={offers} onAuthRequired={onAuthRequired} highlight />
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}

function Section({
  title,
  products,
  onAuthRequired,
  highlight,
}: {
  title: string;
  products: Product[];
  onAuthRequired: () => void;
  highlight?: boolean;
}) {
  if (products.length === 0) return null;
  return (
    <section className="py-6">
      <h2 className={`text-xl font-bold mb-5 ${highlight ? 'text-orange-600' : 'text-neutral-900'}`}>{title}</h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} onAuthRequired={onAuthRequired} />
        ))}
      </div>
    </section>
  );
}

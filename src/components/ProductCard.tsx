import { useState } from 'react';
import { Plus, Check, Leaf, Clock, Star } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { formatINR, type Product } from '@/lib/types';

interface ProductCardProps {
  product: Product;
  onAuthRequired: () => void;
}

// Warm gradient per category so cards feel distinct without external images
const gradients: Record<string, string> = {
  'fresh-juices': 'from-orange-100 via-amber-50 to-rose-100',
  smoothies: 'from-rose-100 via-pink-50 to-purple-100',
  'fruit-bowls': 'from-emerald-100 via-lime-50 to-yellow-100',
  'healthy-snacks': 'from-amber-100 via-orange-50 to-yellow-100',
  desserts: 'from-pink-100 via-rose-50 to-orange-100',
  'special-combos': 'from-teal-100 via-emerald-50 to-green-100',
  candies: 'from-red-100 via-orange-50 to-amber-100',
};

const emojis: Record<string, string[]> = {
  'fresh-juices': ['🥭', '🍹', '🍉', '🍊'],
  smoothies: ['🥤', '🍓', '🫐', '🍌'],
  'fruit-bowls': ['🥗', '🍈', '🍒', '🥝'],
  'healthy-snacks': ['🥜', '🌾', '🍌', '🍬'],
  desserts: ['🍨', '🍮', '🍧', '🍦'],
  'special-combos': ['🎁', '🧺', '🎉', '🛍️'],
  candies: ['🍬', '🍯', '🟠', '🟢'],
};

function categoryOf(product: Product): string {
  const p = product.product_name.toLowerCase();
  if (p.includes('candy')) return 'candies';
  if (p.includes('combo') || p.includes('feast') || p.includes('box')) return 'special-combos';
  if (p.includes('juice') || p.includes('cooler') || p.includes('punch')) return 'fresh-juices';
  if (p.includes('smoothie') || p.includes('lassi')) return 'smoothies';
  if (p.includes('bowl')) return 'fruit-bowls';
  if (p.includes('chikki') || p.includes('chips') || p.includes('makhana') || p.includes('trail')) return 'healthy-snacks';
  return 'desserts';
}

export function ProductCard({ product, onAuthRequired }: ProductCardProps) {
  const { t } = useLanguage();
  const { add, items } = useCart();
  const { session } = useAuth();
  const [justAdded, setJustAdded] = useState(false);

  const inCart = items.some((i) => i.product.id === product.id);
  const cat = categoryOf(product);
  const emojiList = emojis[cat] ?? ['🍽️'];
  const emoji = emojiList[parseInt(product.id.slice(-1), 16) % emojiList.length] ?? emojiList[0];

  const handleAdd = () => {
    if (!product.is_available) return;
    if (!session) {
      onAuthRequired();
      return;
    }
    add(product);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <div className="group bg-white rounded-2xl border border-neutral-200 overflow-hidden hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 flex flex-col">
      <div className={`relative h-32 sm:h-36 bg-gradient-to-br ${gradients[cat] ?? gradients['fresh-juices']} flex items-center justify-center`}>
        <span className="text-5xl sm:text-6xl drop-shadow-sm select-none" aria-hidden>
          {emoji}
        </span>
        {product.is_vegetarian && (
          <span className="absolute top-2 left-2 flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/90 text-[10px] font-semibold text-green-700">
            <Leaf className="w-3 h-3" />
            {t('veg')}
          </span>
        )}
        {!product.is_available && (
          <div className="absolute inset-0 bg-neutral-900/50 flex items-center justify-center">
            <span className="px-3 py-1 rounded-full bg-white text-xs font-semibold text-neutral-800">
              {t('out_of_stock')}
            </span>
          </div>
        )}
        {product.is_featured && product.is_available && (
          <span className="absolute top-2 right-2 flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-500 text-[10px] font-semibold text-white">
            <Star className="w-3 h-3" fill="currentColor" />
          </span>
        )}
      </div>

      <div className="p-3 sm:p-4 flex flex-col flex-1">
        <h3 className="font-semibold text-sm text-neutral-900 leading-snug">{product.product_name}</h3>
        <p className="text-xs text-neutral-500 mt-1 line-clamp-2 leading-relaxed flex-1">{product.description}</p>

        <div className="flex items-center justify-between mt-3">
          <div>
            <div className="text-base font-bold text-neutral-900">{formatINR(Number(product.price))}</div>
            <div className="flex items-center gap-1 text-[11px]">
              {product.is_available ? (
                <span className="flex items-center gap-1 text-green-600 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                  {t('available')}
                </span>
              ) : (
                <span className="flex items-center gap-1 text-neutral-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-neutral-300" />
                  {t('out_of_stock')}
                </span>
              )}
            </div>
          </div>

          <button
            onClick={handleAdd}
            disabled={!product.is_available}
            className={`flex items-center gap-1 px-3.5 py-2 rounded-xl text-sm font-semibold transition-all active:scale-95 ${
              !product.is_available
                ? 'bg-neutral-100 text-neutral-400 cursor-not-allowed'
                : justAdded || inCart
                  ? 'bg-emerald-600 text-white'
                  : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white border border-emerald-200'
            }`}
          >
            {justAdded ? (
              <>
                <Check className="w-4 h-4" />
                {t('added')}
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                {t('add')}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden animate-pulse">
      <div className="h-32 sm:h-36 bg-neutral-100" />
      <div className="p-4 space-y-2">
        <div className="h-4 bg-neutral-100 rounded w-3/4" />
        <div className="h-3 bg-neutral-100 rounded w-full" />
        <div className="h-3 bg-neutral-100 rounded w-1/2" />
        <div className="flex justify-between items-center pt-2">
          <div className="h-5 bg-neutral-100 rounded w-16" />
          <div className="h-9 bg-neutral-100 rounded-xl w-20" />
        </div>
      </div>
    </div>
  );
}

export function DeliveryBadge() {
  const { t } = useLanguage();
  return (
    <div className="flex items-center gap-1.5 text-xs text-neutral-500">
      <Clock className="w-3.5 h-3.5 text-emerald-600" />
      30–40 min · {t('delivery_free')}
    </div>
  );
}

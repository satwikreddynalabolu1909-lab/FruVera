import { Minus, Plus, Trash2, ShoppingBag, ArrowRight } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useCart } from '@/context/CartContext';
import { formatINR } from '@/lib/types';

export function CartDrawer({
  open,
  onClose,
  onCheckout,
}: {
  open: boolean;
  onClose: () => void;
  onCheckout: () => void;
}) {
  const { t } = useLanguage();
  const { items, subtotal, deliveryCharge, total, setQuantity, remove, clear } = useCart();

  if (!open) return null;

  const freeDeliveryGap = Math.max(0, 299 - subtotal);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <button className="absolute inset-0 bg-neutral-900/40 backdrop-blur-sm cursor-default" onClick={onClose} aria-label="close" />
      <aside className="relative w-full sm:max-w-md bg-white h-full flex flex-col shadow-2xl animate-fade-up">
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200">
          <h2 className="text-lg font-bold text-neutral-900 flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-emerald-600" />
            {t('cart_title')}
          </h2>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-neutral-100" aria-label="close">
            <Trash2 className="hidden" />
            <span className="text-sm font-medium text-neutral-500">✕</span>
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
            <span className="text-6xl" aria-hidden>🛒</span>
            <p className="mt-4 font-semibold text-neutral-800">{t('cart_empty')}</p>
            <p className="mt-1 text-sm text-neutral-500">{t('cart_empty_hint')}</p>
          </div>
        ) : (
          <>
            {freeDeliveryGap > 0 && (
              <div className="px-5 py-2.5 bg-emerald-50 text-emerald-800 text-xs font-medium text-center border-b border-emerald-100">
                {t('free_delivery_hint', { amount: formatINR(freeDeliveryGap) })}
              </div>
            )}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {items.map(({ product, quantity }) => (
                <div key={product.id} className="flex gap-3">
                  <div className="w-16 h-16 rounded-xl bg-emerald-50 flex items-center justify-center text-2xl shrink-0" aria-hidden>
                    🍽️
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-neutral-900 leading-snug">{product.product_name}</p>
                      <button onClick={() => remove(product.id)} className="p-1 text-neutral-400 hover:text-red-500 transition-colors" aria-label={t('item_removed')}>
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-neutral-500 mt-0.5">{formatINR(Number(product.price))}</p>
                    <div className="flex items-center justify-between mt-2">
                      <div className="flex items-center gap-3 border border-neutral-200 rounded-full px-2 py-1">
                        <button onClick={() => setQuantity(product.id, quantity - 1)} className="p-1 text-neutral-600 hover:text-emerald-700" aria-label="decrease">
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-sm font-semibold w-4 text-center">{quantity}</span>
                        <button onClick={() => setQuantity(product.id, quantity + 1)} className="p-1 text-neutral-600 hover:text-emerald-700" aria-label="increase">
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-bold text-neutral-900">
                        {formatINR(Number(product.price) * quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
              <button onClick={clear} className="text-xs text-neutral-400 hover:text-red-500 underline">
                {t('clear_cart')}
              </button>
            </div>

            <div className="border-t border-neutral-200 px-5 py-4 space-y-2">
              <div className="flex justify-between text-sm text-neutral-600">
                <span>{t('subtotal')}</span>
                <span>{formatINR(subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm text-neutral-600">
                <span>{t('delivery_charge')}</span>
                <span>{deliveryCharge === 0 ? <em className="text-green-600 font-semibold not-italic">{t('delivery_free')}</em> : formatINR(deliveryCharge)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-neutral-900 pt-1">
                <span>{t('total')}</span>
                <span>{formatINR(total)}</span>
              </div>
              <button
                onClick={onCheckout}
                className="w-full mt-2 py-3 rounded-full bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-semibold flex items-center justify-center gap-2 transition-all"
              >
                {t('checkout')}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

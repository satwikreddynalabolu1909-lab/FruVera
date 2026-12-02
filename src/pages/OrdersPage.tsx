import { useEffect, useState } from 'react';
import { Receipt, ChevronDown, Package } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { formatINR, type Order } from '@/lib/types';
import type { TranslationKey } from '@/i18n';

const statusKeys: Record<string, TranslationKey> = {
  placed: 'status_placed',
  confirmed: 'status_confirmed',
  preparing: 'status_preparing',
  out_for_delivery: 'status_out_for_delivery',
  delivered: 'status_delivered',
  cancelled: 'status_cancelled',
};

const statusColors: Record<string, string> = {
  placed: 'bg-blue-50 text-blue-700 border-blue-200',
  confirmed: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  preparing: 'bg-amber-50 text-amber-700 border-amber-200',
  out_for_delivery: 'bg-purple-50 text-purple-700 border-purple-200',
  delivered: 'bg-green-50 text-green-700 border-green-200',
  cancelled: 'bg-red-50 text-red-700 border-red-200',
};

export function OrdersPage({ onAuthRequired, onBrowse }: { onAuthRequired: () => void; onBrowse: () => void }) {
  const { t } = useLanguage();
  const { session } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    if (!session) {
      setLoading(false);
      return;
    }
    (async () => {
      const { data } = await supabase
        .from('orders')
        .select('*, order_items(*), addresses(*)')
        .order('created_at', { ascending: false });
      setOrders((data as unknown as Order[]) ?? []);
      setLoading(false);
    })();
  }, [session]);

  if (!session) {
    return (
      <main className="max-w-md mx-auto px-4 py-16 pb-24 md:pb-12 text-center">
        <Receipt className="w-14 h-14 text-neutral-300 mx-auto" />
        <p className="mt-4 font-semibold text-neutral-800">{t('err_signin_required')}</p>
        <button onClick={onAuthRequired} className="mt-6 px-6 py-3 rounded-full bg-emerald-600 text-white font-semibold hover:bg-emerald-700">
          {t('get_otp')}
        </button>
      </main>
    );
  }

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12">
      <h1 className="text-2xl font-bold text-neutral-900">{t('order_history')}</h1>

      {loading ? (
        <div className="mt-6 space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-neutral-100 animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="py-16 text-center">
          <Package className="w-14 h-14 text-neutral-300 mx-auto" />
          <p className="mt-4 font-semibold text-neutral-800">{t('orders_empty')}</p>
          <p className="mt-1 text-sm text-neutral-500">{t('orders_empty_hint')}</p>
          <button onClick={onBrowse} className="mt-6 px-6 py-3 rounded-full bg-emerald-600 text-white font-semibold hover:bg-emerald-700">
            {t('hero_cta')}
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {orders.map((order) => (
            <div key={order.id} className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
              <button
                onClick={() => setExpanded(expanded === order.id ? null : order.id)}
                className="w-full flex items-center justify-between p-4 sm:p-5 text-left hover:bg-neutral-50 transition-colors"
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-sm font-bold text-neutral-900">
                      {t('order_number_label')} #{order.order_number}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${statusColors[order.order_status] ?? ''}`}>
                      {t(statusKeys[order.order_status] ?? 'status_placed')}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full border text-[11px] font-semibold bg-neutral-50 text-neutral-600 border-neutral-200">
                      {order.payment_status === 'paid' ? t('payment_paid') : order.payment_method === 'cod' ? t('payment_cod') : t('payment_pending')}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 mt-1.5">
                    {t('placed_on')} {new Date(order.created_at).toLocaleString()} · {order.order_items?.length ?? 0} {t('items_count')}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-bold text-neutral-900">{formatINR(Number(order.total_amount))}</span>
                  <ChevronDown className={`w-4 h-4 text-neutral-400 transition-transform ${expanded === order.id ? 'rotate-180' : ''}`} />
                </div>
              </button>

              {expanded === order.id && (
                <div className="border-t border-neutral-100 px-4 sm:px-5 py-4 bg-neutral-50/60 space-y-2">
                  {(order.order_items ?? []).map((item) => (
                    <div key={item.id} className="flex justify-between text-sm">
                      <span className="text-neutral-700">
                        {item.product_name} <span className="text-neutral-400">× {item.quantity}</span>
                      </span>
                      <span className="font-medium">{formatINR(Number(item.total_price))}</span>
                    </div>
                  ))}
                  <div className="pt-2 mt-2 border-t border-neutral-200 space-y-1 text-sm text-neutral-600">
                    <div className="flex justify-between">
                      <span>{t('subtotal')}</span>
                      <span>{formatINR(Number(order.subtotal))}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>{t('delivery_charge')}</span>
                      <span>{Number(order.delivery_charge) === 0 ? t('delivery_free') : formatINR(Number(order.delivery_charge))}</span>
                    </div>
                    <div className="flex justify-between font-bold text-neutral-900">
                      <span>{t('total')}</span>
                      <span>{formatINR(Number(order.total_amount))}</span>
                    </div>
                  </div>
                  {order.addresses && (
                    <p className="pt-2 text-xs text-neutral-500">
                      {order.addresses.house_number}, {order.addresses.street}
                      {order.addresses.locality ? `, ${order.addresses.locality}` : ''}, {order.addresses.city}, {order.addresses.state} – {order.addresses.pincode}
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

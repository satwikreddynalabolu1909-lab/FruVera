import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  MapPin,
  Plus,
  Banknote,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  User,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { formatINR, type Address } from '@/lib/types';
import type { TranslationKey } from '@/i18n';

interface CheckoutPageProps {
  onBack: () => void;
  onOrderPlaced: (orderNumber: string) => void;
  onAuthRequired: () => void;
}

interface AddressForm {
  house_number: string;
  street: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  address_type: 'home' | 'work' | 'other';
}

const emptyForm: AddressForm = {
  house_number: '',
  street: '',
  locality: '',
  city: '',
  state: 'Telangana',
  pincode: '',
  address_type: 'home',
};

export function CheckoutPage({ onBack, onOrderPlaced, onAuthRequired }: CheckoutPageProps) {
  const { t } = useLanguage();
  const { items, subtotal, deliveryCharge, total, clear } = useCart();
  const { customer, session } = useAuth();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<AddressForm>(emptyForm);
  const [payment, setPayment] = useState<'cod' | 'razorpay'>('cod');
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) {
      onAuthRequired();
      return;
    }
    (async () => {
      const { data } = await supabase.from('addresses').select('*').order('created_at', { ascending: false });
      setAddresses((data as Address[]) ?? []);
      if (data && data.length > 0) setSelectedId((data[0] as Address).id);
      else setShowForm(true);
    })();
  }, [session, onAuthRequired]);

  const idempotencyKey = useMemo(
    () => `order-${customer?.id ?? 'anon'}-${items.map((i) => `${i.product.id}:${i.quantity}`).join('-')}`,
    [customer?.id, items]
  );

  const handleSaveAddress = async () => {
    setError(null);
    if (!form.house_number.trim() || !form.street.trim() || !form.city.trim() || !form.state.trim()) {
      setError('required_field');
      return;
    }
    if (!/^\d{6}$/.test(form.pincode)) {
      setError('invalid_pincode');
      return;
    }
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;
    if (!userId || !customer) {
      onAuthRequired();
      return;
    }
    const { data, error: insertError } = await supabase
      .from('addresses')
      .insert({ ...form, customer_id: userId })
      .select()
      .single();
    if (insertError || !data) {
      setError('err_generic');
      return;
    }
    setAddresses((prev) => [data as Address, ...prev]);
    setSelectedId(data.id);
    setShowForm(false);
    setForm(emptyForm);
  };

  const handleDeleteAddress = async (id: string) => {
    await supabase.from('addresses').delete().eq('id', id);
    setAddresses((prev) => {
      const next = prev.filter((a) => a.id !== id);
      if (selectedId === id) setSelectedId(next[0]?.id ?? null);
      return next;
    });
  };

  const handlePlaceOrder = async () => {
    setError(null);
    if (!customer) {
      onAuthRequired();
      return;
    }
    if (!selectedId) {
      setError('err_address_required');
      return;
    }
    if (payment === 'razorpay') {
      setError('razorpay_disabled');
      return;
    }
    setPlacing(true);
    const { data, error: rpcError } = await supabase.rpc('create_order', {
      p_idempotency_key: idempotencyKey,
      p_address_id: selectedId,
      p_payment_method: payment,
      p_items: items.map((i) => ({ product_id: i.product.id, quantity: i.quantity })),
    });
    setPlacing(false);

    if (rpcError || !data) {
      setError('err_generic');
      return;
    }
    const result = data as { error?: string; order_number?: string };
    if (result.error === 'product_unavailable') {
      setError('err_stock');
      return;
    }
    if (result.error || !result.order_number) {
      setError(result.error === 'invalid_address' ? 'err_address_required' : 'err_generic');
      return;
    }
    clear();
    onOrderPlaced(result.order_number);
  };

  if (items.length === 0) {
    return (
      <main className="max-w-2xl mx-auto px-4 py-16 pb-24 md:pb-12 text-center">
        <span className="text-6xl" aria-hidden>🛒</span>
        <p className="mt-4 font-semibold text-neutral-800">{t('cart_empty')}</p>
        <button onClick={onBack} className="mt-6 px-6 py-3 rounded-full bg-emerald-600 text-white font-semibold hover:bg-emerald-700">
          {t('back_to_home')}
        </button>
      </main>
    );
  }

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12">
      <button onClick={onBack} className="flex items-center gap-1 text-sm font-medium text-neutral-600 hover:text-emerald-700 mb-4">
        <ChevronLeft className="w-4 h-4" />
        {t('back_to_home')}
      </button>
      <h1 className="text-2xl font-bold text-neutral-900">{t('checkout_title')}</h1>

      {/* Items summary */}
      <section className="mt-6 bg-white rounded-2xl border border-neutral-200 p-5">
        <h2 className="font-semibold text-neutral-900 mb-3">{t('cart_title')}</h2>
        <div className="space-y-2">
          {items.map(({ product, quantity }) => (
            <div key={product.id} className="flex justify-between text-sm">
              <span className="text-neutral-700">
                {product.product_name} <span className="text-neutral-400">× {quantity}</span>
              </span>
              <span className="font-medium text-neutral-900">{formatINR(Number(product.price) * quantity)}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 pt-3 border-t border-neutral-100 space-y-1.5">
          <div className="flex justify-between text-sm text-neutral-600">
            <span>{t('subtotal')}</span>
            <span>{formatINR(subtotal)}</span>
          </div>
          <div className="flex justify-between text-sm text-neutral-600">
            <span>{t('delivery_charge')}</span>
            <span>{deliveryCharge === 0 ? <em className="text-green-600 font-semibold not-italic">{t('delivery_free')}</em> : formatINR(deliveryCharge)}</span>
          </div>
          <div className="flex justify-between font-bold text-neutral-900 pt-1">
            <span>{t('total')}</span>
            <span>{formatINR(total)}</span>
          </div>
        </div>
      </section>

      {/* Contact */}
      <section className="mt-4 bg-white rounded-2xl border border-neutral-200 p-5">
        <h2 className="font-semibold text-neutral-900 flex items-center gap-2 mb-2">
          <User className="w-4 h-4 text-emerald-600" />
          {t('contact_info')}
        </h2>
        <p className="text-sm text-neutral-600">
          {customer?.full_name} · {customer?.phone_number}
        </p>
      </section>

      {/* Address */}
      <section className="mt-4 bg-white rounded-2xl border border-neutral-200 p-5">
        <h2 className="font-semibold text-neutral-900 flex items-center gap-2 mb-3">
          <MapPin className="w-4 h-4 text-emerald-600" />
          {t('delivery_address')}
        </h2>
        {addresses.length > 0 && (
          <div className="space-y-2">
            {addresses.map((a) => (
              <label
                key={a.id}
                className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                  selectedId === a.id ? 'border-emerald-500 bg-emerald-50' : 'border-neutral-200 hover:border-neutral-300'
                }`}
              >
                <input
                  type="radio"
                  name="address"
                  checked={selectedId === a.id}
                  onChange={() => setSelectedId(a.id)}
                  className="mt-1 accent-emerald-600"
                />
                <span className="text-sm flex-1">
                  <span className="font-semibold text-neutral-900">
                    {a.address_type === 'home' ? t('address_type_home') : a.address_type === 'work' ? t('address_type_work') : t('address_type_other')}
                  </span>
                  <span className="block text-neutral-600 mt-0.5">
                    {a.house_number}, {a.street}
                    {a.locality ? `, ${a.locality}` : ''}, {a.city}, {a.state} – {a.pincode}
                  </span>
                </span>
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    handleDeleteAddress(a.id);
                  }}
                  className="text-xs text-neutral-400 hover:text-red-500"
                >
                  {t('delete_address')}
                </button>
              </label>
            ))}
          </div>
        )}

        {!showForm ? (
          <button
            onClick={() => setShowForm(true)}
            className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:text-emerald-800"
          >
            <Plus className="w-4 h-4" />
            {t('new_address')}
          </button>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Input label={t('house_number')} value={form.house_number} onChange={(v) => setForm({ ...form, house_number: v })} />
            <Input label={t('street')} value={form.street} onChange={(v) => setForm({ ...form, street: v })} />
            <Input label={t('locality')} value={form.locality} onChange={(v) => setForm({ ...form, locality: v })} />
            <Input label={t('city')} value={form.city} onChange={(v) => setForm({ ...form, city: v })} />
            <Input label={t('state')} value={form.state} onChange={(v) => setForm({ ...form, state: v })} />
            <Input label={t('pincode')} value={form.pincode} onChange={(v) => setForm({ ...form, pincode: v.replace(/\D/g, '').slice(0, 6) })} />
            <div className="col-span-2">
              <div className="flex gap-2">
                {(['home', 'work', 'other'] as const).map((type) => (
                  <button
                    key={type}
                    onClick={() => setForm({ ...form, address_type: type })}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-all ${
                      form.address_type === type
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                        : 'border-neutral-200 text-neutral-600'
                    }`}
                  >
                    {type === 'home' ? t('address_type_home') : type === 'work' ? t('address_type_work') : t('address_type_other')}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={handleSaveAddress}
              className="col-span-2 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold hover:bg-emerald-700 transition-colors"
            >
              {t('save_address')}
            </button>
          </div>
        )}
      </section>

      {/* Payment */}
      <section className="mt-4 bg-white rounded-2xl border border-neutral-200 p-5">
        <h2 className="font-semibold text-neutral-900 mb-3">{t('payment_method')}</h2>
        <div className="space-y-2">
          <label
            className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-all ${
              payment === 'cod' ? 'border-emerald-500 bg-emerald-50' : 'border-neutral-200'
            }`}
          >
            <input type="radio" name="payment" checked={payment === 'cod'} onChange={() => setPayment('cod')} className="mt-1 accent-emerald-600" />
            <Banknote className="w-5 h-5 text-emerald-700 mt-0.5" />
            <span>
              <span className="block text-sm font-semibold text-neutral-900">{t('cod')}</span>
              <span className="block text-xs text-neutral-500 mt-0.5">{t('cod_hint')}</span>
            </span>
          </label>
          <label
            className={`flex items-start gap-3 p-4 rounded-xl border transition-all ${
              payment === 'razorpay' ? 'border-emerald-500 bg-emerald-50' : 'border-neutral-200'
            } ${true ? 'opacity-70' : ''}`}
          >
            <input type="radio" name="payment" checked={payment === 'razorpay'} onChange={() => setPayment('razorpay')} className="mt-1 accent-emerald-600" />
            <CreditCard className="w-5 h-5 text-emerald-700 mt-0.5" />
            <span>
              <span className="block text-sm font-semibold text-neutral-900">
                {t('razorpay')} <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold uppercase">Soon</span>
              </span>
              <span className="block text-xs text-neutral-500 mt-0.5">{t('razorpay_hint')}</span>
            </span>
          </label>
        </div>
      </section>

      {error && (
        <div className="mt-4 flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {t((error as TranslationKey) in ({ required_field: 1, invalid_pincode: 1, err_address_required: 1, razorpay_disabled: 1, err_generic: 1, err_stock: 1 } as Record<string, number>) ? (error as TranslationKey) : 'err_generic')}
        </div>
      )}

      <button
        onClick={handlePlaceOrder}
        disabled={placing}
        className="w-full mt-6 py-4 rounded-full bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-60 text-white font-bold text-base shadow-lg shadow-emerald-600/20 transition-all"
      >
        {placing ? t('placing_order') : `${t('place_order')} · ${formatINR(total)}`}
      </button>
    </main>
  );
}

function Input({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-neutral-500">{label}</span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full px-3 py-2.5 rounded-xl border border-neutral-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none text-sm"
      />
    </label>
  );
}

export function OrderSuccess({ orderNumber, onHome }: { orderNumber: string; onHome: () => void }) {
  const { t } = useLanguage();
  return (
    <main className="max-w-md mx-auto px-4 py-16 pb-24 md:pb-12 text-center animate-fade-up">
      <CheckCircle2 className="w-20 h-20 text-green-500 mx-auto" />
      <h1 className="mt-5 text-2xl font-bold text-neutral-900">{t('order_placed_title')}</h1>
      <p className="mt-2 text-neutral-600">{t('order_placed_body', { order: orderNumber })}</p>
      <p className="mt-1 text-sm text-neutral-400">{t('order_placed_hint')}</p>
      <button
        onClick={onHome}
        className="mt-8 px-8 py-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-all active:scale-95"
      >
        {t('back_to_home')}
      </button>
    </main>
  );
}

import { useEffect, useState } from 'react';
import { User, LogOut, MapPin, Globe, Plus, Trash2, Phone } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { LANGUAGES } from '@/i18n';
import type { Language, TranslationKey } from '@/i18n';
import type { Address } from '@/lib/types';

export function ProfilePage({ onAuthRequired, onBrowse }: { onAuthRequired: () => void; onBrowse: () => void }) {
  const { t, language, setLanguage } = useLanguage();
  const { customer, session, saveProfile, signOut } = useAuth();

  const [name, setName] = useState(customer?.full_name ?? '');
  const [email, setEmail] = useState(customer?.email ?? '');
  const [savedMsg, setSavedMsg] = useState(false);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    house_number: '',
    street: '',
    locality: '',
    city: '',
    state: 'Telangana',
    pincode: '',
    address_type: 'home' as Address['address_type'],
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (customer) setName(customer.full_name);
  }, [customer]);

  useEffect(() => {
    if (!session) return;
    (async () => {
      const { data } = await supabase.from('addresses').select('*').order('created_at', { ascending: false });
      setAddresses((data as Address[]) ?? []);
    })();
  }, [session]);

  if (!session) {
    return (
      <main className="max-w-md mx-auto px-4 py-16 pb-24 md:pb-12 text-center">
        <User className="w-14 h-14 text-neutral-300 mx-auto" />
        <p className="mt-4 font-semibold text-neutral-800">{t('err_signin_required')}</p>
        <button onClick={onAuthRequired} className="mt-6 px-6 py-3 rounded-full bg-emerald-600 text-white font-semibold hover:bg-emerald-700">
          {t('get_otp')}
        </button>
      </main>
    );
  }

  const handleSave = async () => {
    setError(null);
    if (!name.trim()) {
      setError('required_field');
      return;
    }
    const res = await saveProfile(name.trim(), email.trim(), language);
    if (res.ok) {
      setSavedMsg(true);
      setTimeout(() => setSavedMsg(false), 2000);
    } else {
      setError('err_generic');
    }
  };

  const handleLanguageChange = async (lang: Language) => {
    setLanguage(lang);
    await saveProfile(name.trim(), email.trim(), lang);
  };

  const handleSaveAddress = async () => {
    setError(null);
    if (!form.house_number.trim() || !form.street.trim() || !form.city.trim()) {
      setError('required_field');
      return;
    }
    if (!/^\d{6}$/.test(form.pincode)) {
      setError('invalid_pincode');
      return;
    }
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;
    if (!userId) return;
    const { data, error: insertError } = await supabase
      .from('addresses')
      .insert({ ...form, customer_id: userId })
      .select()
      .single();
    if (!insertError && data) {
      setAddresses((prev) => [data as Address, ...prev]);
      setShowForm(false);
      setForm({ ...form, house_number: '', street: '', locality: '', city: '', pincode: '' });
    }
  };

  const handleDeleteAddress = async (id: string) => {
    await supabase.from('addresses').delete().eq('id', id);
    setAddresses((prev) => prev.filter((a) => a.id !== id));
  };

  const typeLabel = (type: Address['address_type']): string =>
    type === 'home' ? t('address_type_home') : type === 'work' ? t('address_type_work') : t('address_type_other');

  return (
    <main className="max-w-2xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12">
      <h1 className="text-2xl font-bold text-neutral-900">{t('profile_title')}</h1>

      <section className="mt-6 bg-white rounded-2xl border border-neutral-200 p-5">
        <div className="flex items-center gap-4">
          <span className="w-14 h-14 rounded-full bg-emerald-600 text-white text-xl font-bold flex items-center justify-center">
            {customer?.full_name?.charAt(0) || <User className="w-6 h-6" />}
          </span>
          <div>
            <p className="font-semibold text-neutral-900">{customer?.full_name || t('complete_profile')}</p>
            <p className="text-sm text-neutral-500 flex items-center gap-1.5 mt-0.5">
              <Phone className="w-3.5 h-3.5" />
              {customer?.phone_number}
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-4">
          <label className="block">
            <span className="text-sm font-medium text-neutral-700">{t('full_name')}</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('full_name_placeholder')}
              className="mt-1.5 w-full px-4 py-2.5 rounded-xl border border-neutral-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none text-sm"
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-neutral-700">{t('email_optional')}</span>
            <input
              type="email"
              value={email ?? ''}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full px-4 py-2.5 rounded-xl border border-neutral-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none text-sm"
            />
          </label>

          <div>
            <span className="text-sm font-medium text-neutral-700 flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-emerald-600" />
              {t('language')}
            </span>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  onClick={() => handleLanguageChange(l.code as Language)}
                  className={`py-2 rounded-xl text-sm font-medium border transition-all ${
                    language === l.code ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-neutral-200 text-neutral-600 hover:border-neutral-300'
                  }`}
                >
                  {l.native}
                </button>
              ))}
            </div>
          </div>

          {error && <p className="text-sm text-red-600">{t(error as TranslationKey)}</p>}
          {savedMsg && <p className="text-sm text-green-600 font-medium">✓ {t('saved')}</p>}

          <button onClick={handleSave} className="w-full py-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-all active:scale-[0.98]">
            {t('save_profile')}
          </button>
        </div>
      </section>

      <section className="mt-4 bg-white rounded-2xl border border-neutral-200 p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-neutral-900 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-600" />
            {t('addresses')}
          </h2>
          <button onClick={() => setShowForm((v) => !v)} className="flex items-center gap-1 text-sm font-semibold text-emerald-700">
            <Plus className="w-4 h-4" />
            {t('add_address')}
          </button>
        </div>

        {addresses.length === 0 && !showForm && <p className="mt-3 text-sm text-neutral-500">{t('no_addresses')}</p>}

        {showForm && (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Field label={t('house_number')} value={form.house_number} onChange={(v) => setForm({ ...form, house_number: v })} />
            <Field label={t('street')} value={form.street} onChange={(v) => setForm({ ...form, street: v })} />
            <Field label={t('locality')} value={form.locality} onChange={(v) => setForm({ ...form, locality: v })} />
            <Field label={t('city')} value={form.city} onChange={(v) => setForm({ ...form, city: v })} />
            <Field label={t('state')} value={form.state} onChange={(v) => setForm({ ...form, state: v })} />
            <Field label={t('pincode')} value={form.pincode} onChange={(v) => setForm({ ...form, pincode: v.replace(/\D/g, '').slice(0, 6) })} />
            <div className="col-span-2 flex gap-2">
              {(['home', 'work', 'other'] as const).map((type) => (
                <button
                  key={type}
                  onClick={() => setForm({ ...form, address_type: type })}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-all ${
                    form.address_type === type ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-neutral-200 text-neutral-600'
                  }`}
                >
                  {typeLabel(type)}
                </button>
              ))}
            </div>
            <button onClick={handleSaveAddress} className="col-span-2 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold hover:bg-emerald-700">
              {t('save_address')}
            </button>
          </div>
        )}

        <div className="mt-4 space-y-2">
          {addresses.map((a) => (
            <div key={a.id} className="flex items-start justify-between gap-3 p-3.5 rounded-xl border border-neutral-200">
              <span className="text-sm">
                <span className="font-semibold text-neutral-900">{typeLabel(a.address_type)}</span>
                <span className="block text-neutral-600 mt-0.5">
                  {a.house_number}, {a.street}
                  {a.locality ? `, ${a.locality}` : ''}, {a.city}, {a.state} – {a.pincode}
                </span>
              </span>
              <button onClick={() => handleDeleteAddress(a.id)} className="p-1.5 text-neutral-400 hover:text-red-500" aria-label={t('delete_address')}>
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      <button
        onClick={signOut}
        className="mt-6 w-full py-3 rounded-full border border-red-200 text-red-600 font-semibold hover:bg-red-50 transition-colors flex items-center justify-center gap-2"
      >
        <LogOut className="w-4 h-4" />
        {t('logout')}
      </button>
      <button onClick={onBrowse} className="mt-3 w-full py-3 rounded-full border border-neutral-200 text-neutral-600 font-semibold hover:bg-neutral-50">
        {t('back_to_home')}
      </button>
    </main>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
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

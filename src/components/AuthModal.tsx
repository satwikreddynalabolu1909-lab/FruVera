import { useState } from 'react';
import { X, Phone, ShieldCheck, ArrowLeft, AlertCircle } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { LANGUAGES } from '@/i18n';
import type { Language, TranslationKey } from '@/i18n';

type Step = 'phone' | 'otp' | 'profile';

const errorKeys: Record<string, TranslationKey> = {
  invalid_phone: 'invalid_phone',
  invalid_otp: 'invalid_otp',
  expired_otp: 'otp_expired',
  too_many_attempts: 'too_many_attempts',
  sms_send_failed: 'sms_failed',
  sms_failed: 'sms_failed',
};

export function AuthModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, language, setLanguage } = useLanguage();
  const { sendOtp, verifyOtp, saveProfile, devOtpCode } = useAuth();

  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [prefLang, setPrefLang] = useState<Language>(language);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [devMode, setDevMode] = useState(false);

  if (!open) return null;

  const reset = () => {
    setStep('phone');
    setCode('');
    setError(null);
    setDevMode(false);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleSendOtp = async () => {
    setError(null);
    setBusy(true);
    const res = await sendOtp(phone);
    setBusy(false);
    if (!res.ok) {
      setError(errorKeys[res.error ?? ''] ?? 'err_generic');
      return;
    }
    setDevMode(res.mode === 'development' && !!res.devCode);
    setStep('otp');
  };

  const handleVerify = async () => {
    setError(null);
    setBusy(true);
    const res = await verifyOtp(phone, code);
    setBusy(false);
    if (!res.ok) {
      setError(errorKeys[res.error ?? ''] ?? 'invalid_otp');
      return;
    }
    setStep('profile');
  };

  const handleSaveProfile = async () => {
    setError(null);
    if (!fullName.trim()) {
      setError('required_field');
      return;
    }
    setBusy(true);
    const res = await saveProfile(fullName.trim(), email.trim(), prefLang);
    setBusy(false);
    if (!res.ok) {
      setError(errorKeys[res.error ?? ''] ?? 'err_generic');
      return;
    }
    handleClose();
  };

  const digits = phone.replace(/\D/g, '').slice(-10);
  const displayPhone = `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <button className="absolute inset-0 bg-neutral-900/50 backdrop-blur-sm cursor-default" onClick={handleClose} aria-label="close" />
      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 sm:p-8 animate-fade-up max-h-[92vh] overflow-y-auto">
        <button onClick={handleClose} className="absolute top-4 right-4 p-2 rounded-full hover:bg-neutral-100" aria-label="close">
          <X className="w-5 h-5 text-neutral-500" />
        </button>

        {step === 'phone' && (
          <>
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 flex items-center justify-center mb-4">
              <Phone className="w-7 h-7 text-emerald-600" />
            </div>
            <h2 className="text-2xl font-bold text-neutral-900">{t('signin_title')}</h2>
            <p className="mt-1.5 text-sm text-neutral-500">{t('signin_subtitle')}</p>

            <label className="block mt-6 text-sm font-medium text-neutral-700">{t('phone_label')}</label>
            <div className="mt-1.5 flex items-center rounded-xl border border-neutral-300 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-100 transition-all overflow-hidden">
              <span className="pl-4 pr-2 py-3 text-sm font-semibold text-neutral-700 border-r border-neutral-200 bg-neutral-50">+91</span>
              <input
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder={t('phone_placeholder')}
                className="flex-1 px-3 py-3 outline-none text-base"
              />
            </div>

            {error && <FormError message={t(errorKeys[error] ? (errorKeys[error] as TranslationKey) : 'err_generic')} />}

            <button
              onClick={handleSendOtp}
              disabled={digits.length !== 10 || busy}
              className="w-full mt-5 py-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-neutral-200 disabled:text-neutral-400 text-white font-semibold transition-all active:scale-[0.98]"
            >
              {busy ? t('loading') : t('get_otp')}
            </button>

            <div className="mt-5">
              <label className="text-xs font-medium text-neutral-500 uppercase tracking-wide">{t('choose_language')}</label>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    onClick={() => {
                      setLanguage(l.code as Language);
                      setPrefLang(l.code as Language);
                    }}
                    className={`py-2 rounded-xl text-sm font-medium border transition-all ${
                      prefLang === l.code
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                        : 'border-neutral-200 text-neutral-600 hover:border-neutral-300'
                    }`}
                  >
                    {l.native}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {step === 'otp' && (
          <>
            <button onClick={() => setStep('phone')} className="p-2 -ml-2 rounded-full hover:bg-neutral-100 mb-2" aria-label="back">
              <ArrowLeft className="w-5 h-5 text-neutral-600" />
            </button>
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 flex items-center justify-center mb-4">
              <ShieldCheck className="w-7 h-7 text-emerald-600" />
            </div>
            <h2 className="text-2xl font-bold text-neutral-900">{t('otp_title')}</h2>
            <p className="mt-1.5 text-sm text-neutral-500">
              {t('otp_subtitle', { phone: displayPhone })}{' '}
              <button onClick={() => setStep('phone')} className="text-emerald-700 font-semibold underline">
                {t('change_number')}
              </button>
            </p>

            {devMode && devOtpCode && (
              <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4">
                <p className="text-sm font-bold text-amber-900 flex items-center gap-1.5">
                  ⚠ {t('dev_mode_title')}
                </p>
                <p className="text-xs text-amber-800 mt-1 leading-relaxed">{t('dev_mode_body')}</p>
                <div className="mt-3 flex items-center gap-3">
                  <span className="text-xs text-amber-800 font-medium">{t('dev_code_label')}:</span>
                  <span className="px-3 py-1 rounded-lg bg-white border border-amber-300 font-mono text-lg font-bold tracking-[0.3em] text-amber-900">
                    {devOtpCode}
                  </span>
                  <button
                    onClick={() => setCode(devOtpCode)}
                    className="text-xs font-semibold text-amber-800 underline"
                  >
                    {t('get_otp')}
                  </button>
                </div>
              </div>
            )}

            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••••"
              className="mt-5 w-full px-4 py-3.5 rounded-xl border border-neutral-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none text-center text-2xl font-bold tracking-[0.4em] transition-all"
            />

            {error && <FormError message={t(errorKeys[error] ? (errorKeys[error] as TranslationKey) : 'invalid_otp')} />}

            <button
              onClick={handleVerify}
              disabled={code.length !== 6 || busy}
              className="w-full mt-5 py-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-neutral-200 disabled:text-neutral-400 text-white font-semibold transition-all active:scale-[0.98]"
            >
              {busy ? t('loading') : t('verify_otp')}
            </button>
            <button
              onClick={handleSendOtp}
              disabled={busy}
              className="w-full mt-2 py-2 text-sm font-medium text-neutral-500 hover:text-emerald-700 transition-colors"
            >
              {t('resend_otp')}
            </button>
          </>
        )}

        {step === 'profile' && (
          <>
            <h2 className="text-2xl font-bold text-neutral-900">{t('complete_profile')}</h2>
            <p className="mt-1.5 text-sm text-neutral-500">
              {t('signed_in_as')}: <span className="font-semibold text-neutral-700">{displayPhone}</span>
            </p>

            <label className="block mt-5 text-sm font-medium text-neutral-700">{t('full_name')}</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={t('full_name_placeholder')}
              className="mt-1.5 w-full px-4 py-3 rounded-xl border border-neutral-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none transition-all"
            />

            <label className="block mt-4 text-sm font-medium text-neutral-700">{t('email_optional')}</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full px-4 py-3 rounded-xl border border-neutral-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none transition-all"
            />

            <label className="block mt-4 text-sm font-medium text-neutral-700">{t('choose_language')}</label>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  onClick={() => setPrefLang(l.code as Language)}
                  className={`py-2 rounded-xl text-sm font-medium border transition-all ${
                    prefLang === l.code
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                      : 'border-neutral-200 text-neutral-600 hover:border-neutral-300'
                  }`}
                >
                  {l.native}
                </button>
              ))}
            </div>

            {error && <FormError message={t('err_generic')} />}

            <button
              onClick={handleSaveProfile}
              disabled={busy}
              className="w-full mt-6 py-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-all active:scale-[0.98] disabled:opacity-60"
            >
              {busy ? t('loading') : t('save_profile')}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function FormError({ message }: { message: string }) {
  return (
    <div className="mt-3 flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2.5">
      <AlertCircle className="w-4 h-4 shrink-0" />
      {message}
    </div>
  );
}

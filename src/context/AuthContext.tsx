import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Customer } from '@/lib/types';
import { supabase } from '@/lib/supabase';

export type AuthStep = 'phone' | 'otp' | 'profile' | 'ready';

interface AuthContextValue {
  session: boolean;
  loading: boolean;
  customer: Customer | null;
  needsProfile: boolean;
  devOtpCode: string | null;
  sendOtp: (phone: string) => Promise<{ ok: boolean; error?: string; mode?: string; devCode?: string }>;
  verifyOtp: (phone: string, code: string) => Promise<{ ok: boolean; error?: string }>;
  saveProfile: (fullName: string, email: string, language: 'en' | 'te' | 'hi') => Promise<{ ok: boolean; error?: string }>;
  refreshCustomer: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const pendingPhoneKey = 'fruvera-pending-phone';
const pendingTokenKey = 'fruvera-pending-token';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(false);
  const [loading, setLoading] = useState(true);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [needsProfile, setNeedsProfile] = useState(false);
  const [devOtpCode, setDevOtpCode] = useState<string | null>(null);

  const fetchCustomer = useCallback(async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;
    if (!userId) {
      setCustomer(null);
      setSession(false);
      return;
    }
    const { data } = await supabase.from('customers').select('*').eq('id', userId).maybeSingle();
    if (data) {
      setCustomer(data as Customer);
      setNeedsProfile(!data.full_name);
      setSession(true);
    } else {
      // Auth user exists but no profile row yet
      setCustomer(null);
      setNeedsProfile(true);
      setSession(true);
    }
  }, []);

  useEffect(() => {
    (async () => {
      await fetchCustomer();
      setLoading(false);
    })();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setSession(false);
        setCustomer(null);
        setNeedsProfile(false);
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        (async () => {
          await fetchCustomer();
          setLoading(false);
        })();
      }
    });
    return () => subscription.unsubscribe();
  }, [fetchCustomer]);

  const sendOtp = useCallback(async (phone: string) => {
    setDevOtpCode(null);
    try {
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/otp-send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: import.meta.env.VITE_SUPABASE_ANON_KEY },
        body: JSON.stringify({ phone }),
      });
      const body = await res.json();
      if (!res.ok) return { ok: false, error: body.error ?? 'sms_failed' };
      if (body.mode === 'development') setDevOtpCode(body.dev_code ?? null);
      localStorage.setItem(pendingPhoneKey, phone);
      return { ok: true, mode: body.mode, devCode: body.dev_code };
    } catch {
      return { ok: false, error: 'sms_failed' };
    }
  }, []);

  const verifyOtp = useCallback(async (phone: string, code: string) => {
    try {
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/otp-verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: import.meta.env.VITE_SUPABASE_ANON_KEY },
        body: JSON.stringify({ phone, code }),
      });
      const body = await res.json();
      if (!res.ok) return { ok: false, error: body.error ?? 'invalid_otp' };
      localStorage.setItem(pendingTokenKey, body.token_hash);
      localStorage.setItem(pendingPhoneKey, phone);
      return { ok: true };
    } catch {
      return { ok: false, error: 'err_generic' };
    }
  }, []);

  // Completes sign-in using the OTP-generated magic link token, then ensures the
  // customers row exists with the verified phone number.
  const completeSignIn = useCallback(
    async (fullName: string, email: string, language: 'en' | 'te' | 'hi') => {
      const tokenHash = localStorage.getItem(pendingTokenKey);
      const phone = localStorage.getItem(pendingPhoneKey);
      if (!tokenHash || !phone) return { ok: false, error: 'err_generic' };

      const { error: verifyError } = await supabase.auth.verifyOtp({
        type: 'magiclink',
        token_hash: tokenHash,
      });
      if (verifyError) return { ok: false, error: 'invalid_otp' };

      localStorage.removeItem(pendingTokenKey);

      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user;
      if (!user) return { ok: false, error: 'err_generic' };

      const { data: existing } = await supabase
        .from('customers')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (!existing) {
        const { error: insertError } = await supabase.from('customers').insert({
          full_name: fullName,
          phone_number: phone.startsWith('+91') ? phone : `+91${phone.replace(/\D/g, '').slice(-10)}`,
          email: email || null,
          preferred_language: language,
        });
        if (insertError) return { ok: false, error: 'err_generic' };
      } else if (fullName || email) {
        await supabase
          .from('customers')
          .update({ full_name: fullName || existing.full_name, email: email || existing.email })
          .eq('id', user.id);
      }

      await fetchCustomer();
      return { ok: true };
    },
    [fetchCustomer]
  );

  const saveProfile = useCallback(
    async (fullName: string, email: string, language: 'en' | 'te' | 'hi') => {
      const tokenHash = localStorage.getItem(pendingTokenKey);
      if (tokenHash) {
        return completeSignIn(fullName, email, language);
      }
      if (!customer) return { ok: false, error: 'err_signin_required' };
      const { error } = await supabase
        .from('customers')
        .update({ full_name: fullName, email: email || null, preferred_language: language })
        .eq('id', customer.id);
      if (error) return { ok: false, error: 'err_generic' };
      await fetchCustomer();
      return { ok: true };
    },
    [customer, completeSignIn, fetchCustomer]
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setSession(false);
    setCustomer(null);
    setNeedsProfile(false);
    localStorage.removeItem(pendingTokenKey);
    localStorage.removeItem(pendingPhoneKey);
  }, []);

  const value = useMemo(
    () => ({
      session,
      loading,
      customer,
      needsProfile,
      devOtpCode,
      sendOtp,
      verifyOtp,
      saveProfile,
      refreshCustomer: fetchCustomer,
      signOut,
    }),
    [session, loading, customer, needsProfile, devOtpCode, sendOtp, verifyOtp, saveProfile, fetchCustomer, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

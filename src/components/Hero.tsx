import { ShieldCheck, Leaf, Truck, BadgePercent } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

export function Hero({ onOrderNow }: { onOrderNow: () => void }) {
  const { t } = useLanguage();

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-emerald-900 via-emerald-800 to-emerald-700">
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 30%, rgba(251, 146, 60, 0.5) 0, transparent 40%), radial-gradient(circle at 80% 70%, rgba(163, 230, 53, 0.4) 0, transparent 45%)',
        }}
      />
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 lg:py-28">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-white/90 text-xs font-medium mb-5">
            <Leaf className="w-3.5 h-3.5 text-lime-300" />
            {t('hero_badge')}
          </span>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold text-white leading-tight tracking-tight">
            {t('hero_title')}
          </h1>
          <p className="mt-4 text-base sm:text-lg text-emerald-50/90 leading-relaxed max-w-xl">
            {t('hero_subtitle')}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              onClick={onOrderNow}
              className="px-7 py-3.5 rounded-full bg-orange-500 hover:bg-orange-600 active:scale-95 text-white font-semibold shadow-lg shadow-orange-500/30 transition-all"
            >
              {t('hero_cta')}
            </button>
            <div className="flex items-center gap-6 text-emerald-100/80 text-sm">
              <span className="flex items-center gap-1.5">
                <Truck className="w-4 h-4" /> 30–40 min
              </span>
              <span className="hidden sm:flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> COD
              </span>
              <span className="hidden sm:flex items-center gap-1.5">
                <BadgePercent className="w-4 h-4" /> {t('section_offers')}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="absolute -bottom-6 -right-4 sm:right-8 text-[9rem] sm:text-[13rem] leading-none opacity-30 select-none pointer-events-none" aria-hidden>
        🥭
      </div>
    </section>
  );
}

export function DemoBanner() {
  const { t } = useLanguage();
  return (
    <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center">
      <p className="text-xs text-amber-800 font-medium">{t('demo_banner')}</p>
    </div>
  );
}

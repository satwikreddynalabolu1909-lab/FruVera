import { useState } from 'react';
import {
  ShoppingBag,
  Search,
  MapPin,
  X,
  Globe,
  Home as HomeIcon,
  LayoutGrid as CategoriesIcon,
  Receipt as OrdersIcon,
  CircleUser as ProfileIcon,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useCart } from '@/context/CartContext';
import { LANGUAGES } from '@/i18n';
import type { Language } from '@/i18n';
import type { Address } from '@/lib/types';

interface HeaderProps {
  onCartClick: () => void;
  onProfileClick: () => void;
  onSearch: (query: string) => void;
  searchQuery: string;
  addresses: Address[];
  defaultAddressId: string | null;
  onNavigate: (page: 'home' | 'categories' | 'orders' | 'profile') => void;
}

export function Header({
  onCartClick,
  onProfileClick,
  onSearch,
  searchQuery,
  addresses,
  defaultAddressId,
  onNavigate,
}: HeaderProps) {
  const { t, language, setLanguage } = useLanguage();
  const { count } = useCart();
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);

  const selectedAddress = addresses.find((a) => a.id === defaultAddressId) ?? addresses[0];
  const locationLabel = selectedAddress
    ? `${selectedAddress.locality || selectedAddress.street}, ${selectedAddress.city}`
    : t('location_default');

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-neutral-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center gap-3 h-16">
          <button onClick={() => onNavigate('home')} className="flex items-center gap-2 shrink-0" aria-label="FruVera home">
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-500 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5 text-white" strokeWidth={2.2} />
            </span>
            <span className="text-xl font-bold tracking-tight text-emerald-800">
              Fru<span className="text-orange-500">Vera</span>
            </span>
          </button>

          <button
            onClick={() => onNavigate('profile')}
            className="hidden md:flex flex-col items-start px-3 py-1.5 rounded-lg hover:bg-neutral-100 transition-colors"
          >
            <span className="flex items-center gap-1 text-[11px] text-neutral-500 uppercase tracking-wide">
              <MapPin className="w-3 h-3" />
              {t('deliver_to')}
            </span>
            <span className="text-sm font-semibold text-neutral-800 max-w-44 truncate">{locationLabel}</span>
          </button>

          <div className="hidden md:flex flex-1 justify-center px-4">
            <div className="relative w-full max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearch(e.target.value)}
                placeholder={t('search_placeholder')}
                className="w-full pl-9 pr-4 py-2.5 rounded-full bg-neutral-100 border border-transparent focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none text-sm transition-all"
              />
            </div>
          </div>

          <div className="flex-1 md:hidden" />

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              onClick={() => setMobileSearchOpen((v) => !v)}
              className="md:hidden p-2.5 rounded-full hover:bg-neutral-100 transition-colors"
              aria-label="Search"
            >
              {mobileSearchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
            </button>

            <div className="relative">
              <button
                onClick={() => setLangOpen((v) => !v)}
                className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-full hover:bg-neutral-100 transition-colors text-sm font-medium"
                aria-label="Language"
              >
                <Globe className="w-4 h-4 text-emerald-700" />
                <span className="hidden lg:inline">{LANGUAGES.find((l) => l.code === language)?.native}</span>
              </button>
              {langOpen && (
                <>
                  <button className="fixed inset-0 z-40 cursor-default" onClick={() => setLangOpen(false)} aria-label="close" />
                  <div className="absolute right-0 top-12 z-50 w-40 bg-white rounded-xl shadow-lg border border-neutral-200 py-1.5">
                    {LANGUAGES.map((l) => (
                      <button
                        key={l.code}
                        onClick={() => {
                          setLanguage(l.code as Language);
                          setLangOpen(false);
                        }}
                        className={`w-full text-left px-4 py-2 text-sm hover:bg-neutral-50 transition-colors ${
                          language === l.code ? 'font-semibold text-emerald-700' : 'text-neutral-700'
                        }`}
                      >
                        {l.native}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <button
              onClick={onCartClick}
              className="relative p-2.5 rounded-full hover:bg-neutral-100 transition-colors"
              aria-label="Cart"
            >
              <ShoppingBag className="w-5 h-5 text-neutral-700" />
              {count > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-5 h-5 rounded-full bg-orange-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {count > 9 ? '9+' : count}
                </span>
              )}
            </button>

            <button
              onClick={onProfileClick}
              className="p-2.5 rounded-full hover:bg-neutral-100 transition-colors"
              aria-label="Profile"
            >
              <span className="w-8 h-8 rounded-full bg-emerald-600 text-white text-sm font-semibold flex items-center justify-center">
                {language === 'te' ? 'అ' : language === 'hi' ? 'अ' : 'F'}
              </span>
            </button>
          </div>
        </div>

        {mobileSearchOpen && (
          <div className="md:hidden pb-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => onSearch(e.target.value)}
                placeholder={t('search_placeholder')}
                className="w-full pl-9 pr-4 py-2.5 rounded-full bg-neutral-100 border border-transparent focus:bg-white focus:border-emerald-500 outline-none text-sm"
              />
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

export function MobileBottomNav({
  active,
  onNavigate,
}: {
  active: 'home' | 'categories' | 'orders' | 'cart' | 'profile';
  onNavigate: (page: 'home' | 'categories' | 'orders' | 'cart' | 'profile') => void;
}) {
  const { t } = useLanguage();
  const { count } = useCart();

  const items = [
    { key: 'home', label: t('nav_home') },
    { key: 'categories', label: t('nav_categories') },
    { key: 'orders', label: t('nav_orders') },
    { key: 'cart', label: t('nav_cart') },
    { key: 'profile', label: t('nav_profile') },
  ] as const;

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-neutral-200 pb-safe">
      <div className="grid grid-cols-5 h-16">
        {items.map((item) => {
          const isActive = active === item.key;
          return (
            <button
              key={item.key}
              onClick={() => onNavigate(item.key)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                isActive ? 'text-emerald-700' : 'text-neutral-500'
              }`}
            >
              <span className="relative">
                <NavIcon itemKey={item.key} active={isActive} />
                {item.key === 'cart' && count > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 w-4 h-4 rounded-full bg-orange-500 text-white text-[9px] font-bold flex items-center justify-center">
                    {count > 9 ? '9+' : count}
                  </span>
                )}
              </span>
              {item.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function NavIcon({ itemKey, active }: { itemKey: 'home' | 'categories' | 'orders' | 'cart' | 'profile'; active: boolean }) {
  const cls = 'w-5 h-5';
  const stroke = active ? 2.4 : 1.8;
  return (
    <>
      {itemKey === 'home' && <HomeIcon className={cls} strokeWidth={stroke} />}
      {itemKey === 'categories' && <CategoriesIcon className={cls} strokeWidth={stroke} />}
      {itemKey === 'orders' && <OrdersIcon className={cls} strokeWidth={stroke} />}
      {itemKey === 'cart' && <ShoppingBag className={cls} strokeWidth={stroke} />}
      {itemKey === 'profile' && <ProfileIcon className={cls} strokeWidth={stroke} />}
    </>
  );
}



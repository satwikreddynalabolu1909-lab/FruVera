import { useCallback, useEffect, useState } from 'react';
import { LanguageProvider } from '@/context/LanguageContext';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { Header, MobileBottomNav } from '@/components/Header';
import { AuthModal } from '@/components/AuthModal';
import { CartDrawer } from '@/components/CartDrawer';
import { HomePage } from '@/pages/HomePage';
import { CheckoutPage, OrderSuccess } from '@/pages/CheckoutPage';
import { OrdersPage } from '@/pages/OrdersPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { AdminDashboard } from '@/pages/AdminDashboard';
import { supabase } from '@/lib/supabase';
import type { Category, Product } from '@/lib/types';

type Page = 'home' | 'categories' | 'orders' | 'cart' | 'profile' | 'checkout' | 'success' | 'admin';

function Shell() {
  const { session, loading } = useAuth();
  const [page, setPage] = useState<Page>('home');
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    const [catRes, prodRes] = await Promise.all([
      supabase.from('categories').select('*').eq('is_active', true).order('created_at'),
      supabase.from('products').select('*').order('created_at', { ascending: false }),
    ]);
    setCategories((catRes.data as Category[]) ?? []);
    setProducts((prodRes.data as Product[]) ?? []);
    setDataLoading(false);
  }, []);

  useEffect(() => {
    (async () => {
      await loadCatalog();
    })();
  }, [loadCatalog]);

  useEffect(() => {
    if (window.location.pathname === '/admin') setPage('admin');
  }, []);

  const requireAuth = useCallback(() => {
    setAuthOpen(true);
  }, []);

  const navigate = useCallback((p: Page) => {
    setPage(p);
    setCartOpen(false);
    window.scrollTo({ top: 0 });
  }, []);

  const onNav = useCallback(
    (target: 'home' | 'categories' | 'orders' | 'cart' | 'profile') => {
      if (target === 'cart') {
        setCartOpen(true);
        return;
      }
      navigate(target);
    },
    [navigate]
  );

  const onSelectCategory = useCallback(
    (slug: string | null) => {
      setSelectedCategory(slug);
      setSearchQuery('');
      navigate('home');
    },
    [navigate]
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50">
        <div className="w-10 h-10 border-emerald-600 border-t-transparent rounded-full animate-spin" style={{ borderWidth: 3 }} />
      </div>
    );
  }

  if (page === 'admin') {
    return <AdminDashboard onExit={() => navigate('home')} onCatalogChanged={loadCatalog} />;
  }

  return (
    <div className="min-h-screen bg-neutral-50">
      <Header
        onCartClick={() => setCartOpen(true)}
        onProfileClick={() => {
          if (session) navigate('profile');
          else requireAuth();
        }}
        onSearch={setSearchQuery}
        searchQuery={searchQuery}
        addresses={[]}
        defaultAddressId={null}
        onNavigate={(p) => (p === 'home' || p === 'categories' ? navigate('home') : session ? navigate(p) : requireAuth())}
      />

      {page === 'home' && (
        <HomePage
          categories={categories}
          products={products}
          loading={dataLoading}
          selectedCategory={selectedCategory}
          onSelectCategory={onSelectCategory}
          searchQuery={searchQuery}
          onAuthRequired={requireAuth}
        />
      )}

      {page === 'checkout' && (
        <CheckoutPage
          onBack={() => navigate('home')}
          onOrderPlaced={(orderNumber) => {
            setPlacedOrder(orderNumber);
            navigate('success');
          }}
          onAuthRequired={requireAuth}
        />
      )}

      {page === 'success' && <OrderSuccess orderNumber={placedOrder ?? ''} onHome={() => navigate('home')} />}

      {page === 'orders' && <OrdersPage onAuthRequired={requireAuth} onBrowse={() => navigate('home')} />}

      {page === 'profile' && <ProfilePage onAuthRequired={requireAuth} onBrowse={() => navigate('home')} />}

      <MobileBottomNav
        active={page === 'checkout' || page === 'success' ? 'home' : page === 'cart' ? 'cart' : (page as 'home' | 'categories' | 'orders' | 'profile')}
        onNavigate={onNav}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        onCheckout={() => {
          setCartOpen(false);
          if (session) navigate('checkout');
          else requireAuth();
        }}
      />

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <CartProvider>
          <Shell />
        </CartProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}

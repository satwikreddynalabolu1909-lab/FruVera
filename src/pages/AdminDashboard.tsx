import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  BarChart3,
  LogOut,
  Plus,
  Pencil,
  Trash2,
  Search,
  X,
  AlertCircle,
  ChevronDown,
  ImagePlus,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { supabase } from '@/lib/supabase';
import { formatINR, type Category, type Order, type Product, type Customer } from '@/lib/types';

type Tab = 'dashboard' | 'products' | 'orders' | 'customers' | 'reports';

export function AdminDashboard({ onExit, onCatalogChanged }: { onExit: () => void; onCatalogChanged: () => Promise<void> }) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<Tab>('dashboard');
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [notAdmin, setNotAdmin] = useState(false);

  const load = async () => {
    const [catRes, prodRes, ordRes, custRes] = await Promise.all([
      supabase.from('categories').select('*').order('created_at'),
      supabase.from('products').select('*').order('created_at', { ascending: false }),
      supabase.from('orders').select('*, order_items(*), addresses(*), customers(*)').order('created_at', { ascending: false }),
      supabase.from('customers').select('*').order('created_at', { ascending: false }),
    ]);
    setCategories((catRes.data as Category[]) ?? []);
    setProducts((prodRes.data as Product[]) ?? []);
    setOrders((ordRes.data as unknown as Order[]) ?? []);
    setCustomers((custRes.data as Customer[]) ?? []);
  };

  useEffect(() => {
    (async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        setNotAdmin(true);
        setLoading(false);
        return;
      }
      const { data: adminCheck } = await supabase.rpc('is_admin');
      if (!adminCheck) {
        setNotAdmin(true);
        setLoading(false);
        return;
      }
      await load();
      setLoading(false);
    })();
  }, []);

  if (loading) {
    return <div className="min-h-screen bg-neutral-100 flex items-center justify-center text-neutral-400">{t('loading')}</div>;
  }

  if (notAdmin) {
    return (
      <div className="min-h-screen bg-neutral-100 flex items-center justify-center p-4">
        <div className="bg-white border border-neutral-200 rounded-2xl p-8 max-w-sm text-center shadow-sm">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto" />
          <h1 className="mt-4 text-lg font-bold text-neutral-900">Access Denied</h1>
          <p className="mt-2 text-sm text-neutral-500">This area is restricted to FruVera administrators.</p>
          <button onClick={onExit} className="mt-6 px-6 py-2.5 rounded-full bg-emerald-600 text-white font-semibold hover:bg-emerald-700">
            {t('back_to_home')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-100">
      <div className="flex">
        <aside className="hidden lg:flex flex-col w-60 min-h-screen bg-emerald-950 text-emerald-100 p-4 fixed inset-y-0">
          <div className="flex items-center gap-2 px-2 py-4">
            <span className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white font-bold">F</span>
            <span className="font-bold text-white">FruVera Admin</span>
          </div>
          <nav className="mt-4 space-y-1">
            {(
              [
                ['dashboard', 'Dashboard', LayoutDashboard],
                ['products', 'Products', Package],
                ['orders', 'Orders', ShoppingCart],
                ['customers', 'Customers', Users],
                ['reports', 'Reports', BarChart3],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                onClick={() => setTab(key as Tab)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  tab === key ? 'bg-emerald-800 text-white' : 'text-emerald-200/70 hover:bg-emerald-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </nav>
          <button onClick={onExit} className="mt-auto flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-emerald-200/70 hover:bg-emerald-900">
            <LogOut className="w-4 h-4" />
            {t('back_to_home')}
          </button>
        </aside>

        <div className="lg:hidden fixed top-0 inset-x-0 z-40 bg-emerald-950 text-white px-4 py-3 flex items-center gap-2 overflow-x-auto no-scrollbar">
          {(['dashboard', 'products', 'orders', 'customers', 'reports'] as const).map((key) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === key ? 'bg-emerald-600' : 'bg-emerald-900 text-emerald-200'
              }`}
            >
              {key.charAt(0).toUpperCase() + key.slice(1)}
            </button>
          ))}
          <button onClick={onExit} className="px-3.5 py-1.5 rounded-full bg-emerald-900 text-emerald-200 text-xs font-semibold whitespace-nowrap">
            Exit
          </button>
        </div>

        <main className="flex-1 lg:ml-60 p-4 sm:p-6 pt-16 lg:pt-6 pb-16">
          {tab === 'dashboard' && <DashboardTab orders={orders} customers={customers} products={products} />}
          {tab === 'products' && <ProductsTab products={products} categories={categories} reload={load} />}
          {tab === 'orders' && <OrdersTab orders={orders} setOrders={setOrders} />}
          {tab === 'customers' && <CustomersTab customers={customers} orders={orders} />}
          {tab === 'reports' && <ReportsTab orders={orders} />}
        </main>
      </div>
    </div>
  );
}

function DashboardTab({ orders, customers, products }: { orders: Order[]; customers: Customer[]; products: Product[] }) {
  const today = new Date().toDateString();
  const todays = orders.filter((o) => new Date(o.created_at).toDateString() === today);
  const totalSales = orders.filter((o) => o.order_status !== 'cancelled').reduce((s, o) => s + Number(o.total_amount), 0);
  const pending = orders.filter((o) => !['delivered', 'cancelled'].includes(o.order_status)).length;
  const completed = orders.filter((o) => o.order_status === 'delivered').length;

  const stats = [
    ['Total Orders', String(orders.length), '🧾'],
    ["Today's Orders", String(todays.length), '📅'],
    ['Total Sales', formatINR(totalSales), '💰'],
    ['Pending Orders', String(pending), '⏳'],
    ['Completed Orders', String(completed), '✅'],
    ['Total Customers', String(customers.length), '👥'],
    ['Products', String(products.length), '📦'],
  ] as const;

  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900">Dashboard</h1>
      <div className="mt-5 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
        {stats.map(([label, value, emoji]) => (
          <div key={label} className="bg-white rounded-2xl border border-neutral-200 p-5">
            <span className="text-2xl" aria-hidden>{emoji}</span>
            <p className="mt-2 text-xs font-medium text-neutral-500 uppercase tracking-wide">{label}</p>
            <p className="mt-1 text-2xl font-bold text-neutral-900">{value}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-8 font-bold text-neutral-900">Recent Orders</h2>
      <div className="mt-3 bg-white rounded-2xl border border-neutral-200 overflow-hidden">
        {orders.slice(0, 5).map((o) => (
          <div key={o.id} className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-neutral-100 last:border-0 text-sm">
            <span className="font-mono font-semibold">#{o.order_number}</span>
            <span className="text-neutral-500 hidden sm:inline">{new Date(o.created_at).toLocaleDateString()}</span>
            <StatusPill status={o.order_status} />
            <span className="font-bold">{formatINR(Number(o.total_amount))}</span>
          </div>
        ))}
        {orders.length === 0 && <p className="px-5 py-8 text-sm text-neutral-500 text-center">No orders yet.</p>}
      </div>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const colors: Record<string, string> = {
    placed: 'bg-blue-50 text-blue-700 border-blue-200',
    confirmed: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    preparing: 'bg-amber-50 text-amber-700 border-amber-200',
    out_for_delivery: 'bg-purple-50 text-purple-700 border-purple-200',
    delivered: 'bg-green-50 text-green-700 border-green-200',
    cancelled: 'bg-red-50 text-red-700 border-red-200',
  };
  return (
    <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${colors[status] ?? ''}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
}

const emptyProductForm = {
  product_name: '',
  description: '',
  price: '',
  category_id: '',
  is_vegetarian: true,
  is_available: true,
  is_featured: false,
};

function ProductsTab({ products, categories, reload }: { products: Product[]; categories: Category[]; reload: () => Promise<void> }) {
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const [form, setForm] = useState({ ...emptyProductForm });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [catModal, setCatModal] = useState(false);
  const [newCat, setNewCat] = useState({ category_name: '', slug: '', description: '' });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const openNew = () => {
    setForm({ ...emptyProductForm, category_id: categories[0]?.id ?? '' });
    setImageFile(null);
    setImagePreview(null);
    setEditing('new');
  };

  const openEdit = (p: Product) => {
    setForm({
      product_name: p.product_name,
      description: p.description,
      price: String(p.price),
      category_id: p.category_id,
      is_vegetarian: p.is_vegetarian,
      is_available: p.is_available,
      is_featured: p.is_featured,
    });
    setImageFile(null);
    setImagePreview(p.image_url);
    setEditing(p);
  };

  const handleFilePick = (file: File | null) => {
    setImageFile(file);
    setImagePreview(file ? URL.createObjectURL(file) : null);
  };

  const uploadImage = async (productId: string): Promise<string | null> => {
    if (!imageFile) return null;
    const ext = imageFile.name.split('.').pop()?.toLowerCase() || 'jpg';
    const path = `${productId}.${ext}`;
    const { error: upError } = await supabase.storage
      .from('product-images')
      .upload(path, imageFile, { contentType: imageFile.type, upsert: true });
    if (upError) throw upError;
    return supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl;
  };

  const handleSave = async () => {
    setError(null);
    if (!form.product_name.trim() || !form.category_id || !form.price) {
      setError('Please fill name, category and price');
      return;
    }
    const price = Number(form.price);
    if (!Number.isFinite(price) || price < 0) {
      setError('Please enter a valid price');
      return;
    }
    setUploading(true);

    let newId: string | null = null;
    const payload = {
      product_name: form.product_name.trim(),
      description: form.description.trim(),
      price,
      category_id: form.category_id,
      is_vegetarian: form.is_vegetarian,
      is_available: form.is_available,
      is_featured: form.is_featured,
    };

    if (editing === 'new') {
      const { data, error: dbError } = await supabase.from('products').insert(payload).select('id').single();
      if (dbError || !data) {
        setError(dbError?.message ?? 'Save failed');
        setUploading(false);
        return;
      }
      newId = data.id;
    }

    try {
      const productId = editing !== 'new' && editing ? editing.id : newId!;
      const publicUrl = await uploadImage(productId);
      if (publicUrl) {
        await supabase.from('products').update({ image_url: publicUrl }).eq('id', productId);
      } else if (editing !== 'new' && editing) {
        await supabase.from('products').update(payload).eq('id', editing.id);
      }
    } catch (upErr) {
      setError(upErr instanceof Error ? upErr.message : 'Image upload failed');
      setUploading(false);
      return;
    }

    setUploading(false);
    setEditing(null);
    await reload();
    await onCatalogChanged();
  };

  const handleDelete = async (id: string) => {
    await supabase.from('products').delete().eq('id', id);
    await reload();
    await onCatalogChanged();
  };

  const toggleAvailability = async (p: Product) => {
    await supabase.from('products').update({ is_available: !p.is_available }).eq('id', p.id);
    await reload();
    await onCatalogChanged();
  };

  const handleAddCategory = async () => {
    if (!newCat.category_name.trim() || !newCat.slug.trim()) return;
    await supabase.from('categories').insert({
      category_name: newCat.category_name.trim(),
      slug: newCat.slug.trim().toLowerCase().replace(/\s+/g, '-'),
      description: newCat.description.trim(),
      is_active: true,
    });
    setCatModal(false);
    setNewCat({ category_name: '', slug: '', description: '' });
    await reload();
    await onCatalogChanged();
  };

  return (
    <div>
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold text-neutral-900">Product Management</h1>
        <div className="flex gap-2">
          <button onClick={() => setCatModal(true)} className="px-4 py-2 rounded-full border border-neutral-300 text-sm font-semibold text-neutral-700 hover:bg-neutral-50">
            Add Category
          </button>
          <button onClick={openNew} className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700">
            <Plus className="w-4 h-4" /> Add Product
          </button>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {products.map((p) => (
          <div key={p.id} className="bg-white rounded-2xl border border-neutral-200 p-4">
            <div className="flex items-start gap-3">
              {p.image_url ? (
                <img src={p.image_url} alt={p.product_name} className="w-14 h-14 rounded-xl object-cover" />
              ) : (
                <span className="w-14 h-14 rounded-xl bg-emerald-50 flex items-center justify-center text-2xl shrink-0" aria-hidden>🍬</span>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-neutral-900 text-sm">{p.product_name}</p>
                  <span className="font-bold text-neutral-900">{formatINR(Number(p.price))}</span>
                </div>
                <p className="text-xs text-neutral-500 mt-0.5 line-clamp-2">{p.description}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <button
                onClick={() => toggleAvailability(p)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                  p.is_available ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-neutral-100 text-neutral-500 border border-neutral-200'
                }`}
              >
                {p.is_available ? 'Available' : 'Unavailable'}
              </button>
              <div className="flex gap-1">
                <button onClick={() => openEdit(p)} className="p-2 rounded-lg hover:bg-neutral-100 text-neutral-600" aria-label="Edit">
                  <Pencil className="w-4 h-4" />
                </button>
                <button onClick={() => handleDelete(p.id)} className="p-2 rounded-lg hover:bg-red-50 text-red-500" aria-label="Delete">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
        {products.length === 0 && <p className="text-sm text-neutral-500 py-6">No products yet. Add your first one.</p>}
      </div>

      {(editing || catModal) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button className="absolute inset-0 bg-neutral-900/50 cursor-default" onClick={() => { setEditing(null); setCatModal(false); }} aria-label="close" />
          <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-lg text-neutral-900">{catModal ? 'Add Category' : editing === 'new' ? 'Add Product' : 'Edit Product'}</h2>
              <button onClick={() => { setEditing(null); setCatModal(false); }} className="p-2 rounded-full hover:bg-neutral-100" aria-label="close">
                <X className="w-5 h-5" />
              </button>
            </div>

            {catModal ? (
              <div className="space-y-3">
                <AdminInput label="Category Name" value={newCat.category_name} onChange={(v) => setNewCat({ ...newCat, category_name: v })} />
                <AdminInput label="Slug (e.g. fresh-juices)" value={newCat.slug} onChange={(v) => setNewCat({ ...newCat, slug: v })} />
                <AdminInput label="Description" value={newCat.description} onChange={(v) => setNewCat({ ...newCat, description: v })} />
                <button onClick={handleAddCategory} className="w-full py-3 rounded-full bg-emerald-600 text-white font-semibold hover:bg-emerald-700">
                  Save Category
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-32 rounded-2xl border-2 border-dashed border-neutral-300 hover:border-emerald-400 flex flex-col items-center justify-center gap-2 text-neutral-500 transition-colors overflow-hidden"
                >
                  {imagePreview ? (
                    <img src={imagePreview} alt="Product preview" className="w-full h-full object-cover" />
                  ) : (
                    <>
                      <ImagePlus className="w-8 h-8" />
                      <span className="text-sm font-medium">Upload photo</span>
                      <span className="text-xs text-neutral-400">PNG, JPG or WebP, max 2 MB</span>
                    </>
                  )}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => handleFilePick(e.target.files?.[0] ?? null)}
                />

                <AdminInput label="Product Name" value={form.product_name} onChange={(v) => setForm({ ...form, product_name: v })} />
                <AdminInput label="Description" value={form.description} onChange={(v) => setForm({ ...form, description: v })} />
                <AdminInput label="Price (₹)" type="number" value={form.price} onChange={(v) => setForm({ ...form, price: v })} />
                <label className="block">
                  <span className="text-xs font-medium text-neutral-500">Category</span>
                  <select
                    value={form.category_id}
                    onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                    className="mt-1 w-full px-3 py-2.5 rounded-xl border border-neutral-300 text-sm outline-none focus:border-emerald-500"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.category_name}</option>
                    ))}
                  </select>
                </label>
                <div className="flex gap-4 text-sm">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={form.is_vegetarian} onChange={(e) => setForm({ ...form, is_vegetarian: e.target.checked })} className="accent-emerald-600" />
                    Vegetarian
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={form.is_available} onChange={(e) => setForm({ ...form, is_available: e.target.checked })} className="accent-emerald-600" />
                    Available
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} className="accent-emerald-600" />
                    Featured
                  </label>
                </div>
                {error && <p className="text-sm text-red-600">{error}</p>}
                <button onClick={handleSave} disabled={uploading} className="w-full py-3 rounded-full bg-emerald-600 text-white font-semibold hover:bg-emerald-700 disabled:opacity-60">
                  {uploading ? 'Saving…' : 'Save Product'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function AdminInput({ label, value, onChange, type = 'text' }: { label: string; value: string; onChange: (v: string) => void; type?: string }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-neutral-500">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full px-3 py-2.5 rounded-xl border border-neutral-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none text-sm"
      />
    </label>
  );
}

const STATUSES = ['placed', 'confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled'] as const;

function OrdersTab({ orders, setOrders }: { orders: Order[]; setOrders: (o: Order[]) => void }) {
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  const filtered = useMemo(
    () => orders.filter((o) => o.order_number.toLowerCase().includes(search.toLowerCase())),
    [orders, search]
  );

  const updateStatus = async (order: Order, status: Order['order_status']) => {
    const { data, error } = await supabase
      .from('orders')
      .update({ order_status: status })
      .eq('id', order.id)
      .select('*, order_items(*), addresses(*), customers(*)')
      .single();
    if (!error && data) {
      setOrders(orders.map((o) => (o.id === order.id ? (data as unknown as Order) : o)));
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900">Order Management</h1>
      <div className="mt-4 relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by order ID…"
          className="w-full pl-9 pr-4 py-2.5 rounded-full border border-neutral-300 text-sm outline-none focus:border-emerald-500"
        />
      </div>

      <div className="mt-5 space-y-3">
        {filtered.map((o) => {
          const cust = (o as unknown as { customers?: Customer }).customers;
          return (
            <div key={o.id} className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
              <button onClick={() => setExpanded(expanded === o.id ? null : o.id)} className="w-full flex items-center justify-between p-4 text-left hover:bg-neutral-50 gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-sm font-bold text-neutral-900">#{o.order_number}</p>
                  <p className="text-xs text-neutral-500 mt-1 truncate">
                    {cust?.full_name ?? '—'} · {cust?.phone_number ?? ''} · {new Date(o.created_at).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <StatusPill status={o.order_status} />
                  <span className="font-bold">{formatINR(Number(o.total_amount))}</span>
                  <ChevronDown className={`w-4 h-4 text-neutral-400 transition-transform ${expanded === o.id ? 'rotate-180' : ''}`} />
                </div>
              </button>
              {expanded === o.id && (
                <div className="border-t border-neutral-100 p-4 bg-neutral-50/60 grid md:grid-cols-2 gap-6">
                  <div>
                    <p className="text-xs font-bold text-neutral-500 uppercase tracking-wide mb-2">Items</p>
                    {(o.order_items ?? []).map((i) => (
                      <div key={i.id} className="flex justify-between text-sm py-1">
                        <span>{i.product_name} × {i.quantity}</span>
                        <span className="font-medium">{formatINR(Number(i.total_price))}</span>
                      </div>
                    ))}
                    <p className="text-xs font-bold text-neutral-500 uppercase tracking-wide mt-4 mb-1">Delivery Address</p>
                    {o.addresses && (
                      <p className="text-sm text-neutral-600">
                        {o.addresses.house_number}, {o.addresses.street}, {o.addresses.city}, {o.addresses.state} – {o.addresses.pincode}
                      </p>
                    )}
                    <p className="text-xs text-neutral-500 mt-2">
                      Payment: {o.payment_method === 'cod' ? 'Cash on Delivery' : 'Razorpay'} · {o.payment_status}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-neutral-500 uppercase tracking-wide mb-2">Update Status</p>
                    <div className="flex flex-wrap gap-2">
                      {STATUSES.map((s) => (
                        <button
                          key={s}
                          onClick={() => updateStatus(o, s)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                            o.order_status === s ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-neutral-600 border-neutral-300 hover:border-emerald-400'
                          }`}
                        >
                          {s.replace(/_/g, ' ')}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {filtered.length === 0 && <p className="text-sm text-neutral-500 text-center py-10">No orders found.</p>}
      </div>
    </div>
  );
}

function CustomersTab({ customers, orders }: { customers: Customer[]; orders: Order[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900">Customers</h1>
      <div className="mt-5 bg-white rounded-2xl border border-neutral-200 overflow-hidden">
        {customers.map((c) => {
          const cOrders = orders.filter((o) => o.customer_id === c.id);
          const spent = cOrders.filter((o) => o.order_status !== 'cancelled').reduce((s, o) => s + Number(o.total_amount), 0);
          return (
            <div key={c.id} className="border-b border-neutral-100 last:border-0">
              <button onClick={() => setExpanded(expanded === c.id ? null : c.id)} className="w-full flex items-center justify-between p-4 text-left hover:bg-neutral-50 gap-3">
                <div>
                  <p className="font-semibold text-sm text-neutral-900">{c.full_name || 'Unnamed'}</p>
                  <p className="text-xs text-neutral-500">{c.phone_number} · joined {new Date(c.created_at).toLocaleDateString()}</p>
                </div>
                <div className="flex items-center gap-4 text-sm">
                  <span className="text-neutral-500 hidden sm:inline">{cOrders.length} orders</span>
                  <span className="font-bold">{formatINR(spent)}</span>
                  <ChevronDown className={`w-4 h-4 text-neutral-400 transition-transform ${expanded === c.id ? 'rotate-180' : ''}`} />
                </div>
              </button>
              {expanded === c.id && (
                <div className="px-4 pb-4">
                  {cOrders.map((o) => (
                    <div key={o.id} className="flex items-center justify-between gap-3 py-2 border-t border-neutral-100 text-sm">
                      <span className="font-mono text-xs">#{o.order_number}</span>
                      <span className="text-neutral-500 text-xs">{new Date(o.created_at).toLocaleDateString()}</span>
                      <StatusPill status={o.order_status} />
                      <span className="font-semibold">{formatINR(Number(o.total_amount))}</span>
                    </div>
                  ))}
                  {cOrders.length === 0 && <p className="text-xs text-neutral-400 py-2">No orders yet.</p>}
                </div>
              )}
            </div>
          );
        })}
        {customers.length === 0 && <p className="text-sm text-neutral-500 text-center py-10">No customers yet.</p>}
      </div>
    </div>
  );
}

function ReportsTab({ orders }: { orders: Order[] }) {
  const daily = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of orders) {
      if (o.order_status === 'cancelled') continue;
      const d = new Date(o.created_at).toLocaleDateString();
      map.set(d, (map.get(d) ?? 0) + Number(o.total_amount));
    }
    return Array.from(map.entries()).slice(-14);
  }, [orders]);

  const monthly = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of orders) {
      if (o.order_status === 'cancelled') continue;
      const d = new Date(o.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'long' });
      map.set(d, (map.get(d) ?? 0) + Number(o.total_amount));
    }
    return Array.from(map.entries());
  }, [orders]);

  const bestSelling = useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of orders) {
      for (const item of o.order_items ?? []) {
        counts.set(item.product_name, (counts.get(item.product_name) ?? 0) + item.quantity);
      }
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [orders]);

  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900">Reports</h1>
      <div className="mt-5 grid md:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-neutral-200 p-5">
          <h2 className="font-semibold text-neutral-900">Daily Sales</h2>
          <div className="mt-4 space-y-2">
            {daily.map(([day, total]) => (
              <div key={day} className="flex items-center gap-3 text-sm">
                <span className="w-24 text-neutral-500 text-xs shrink-0">{day}</span>
                <div className="flex-1 h-2.5 rounded-full bg-neutral-100 overflow-hidden">
                  <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, (total / Math.max(...daily.map((d) => d[1]), 1)) * 100)}%` }} />
                </div>
                <span className="font-semibold w-20 text-right">{formatINR(total)}</span>
              </div>
            ))}
            {daily.length === 0 && <p className="text-sm text-neutral-500">No sales data yet.</p>}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200 p-5">
          <h2 className="font-semibold text-neutral-900">Monthly Sales</h2>
          <div className="mt-4 space-y-2">
            {monthly.map(([month, total]) => (
              <div key={month} className="flex justify-between text-sm border-b border-neutral-100 pb-2">
                <span className="text-neutral-600">{month}</span>
                <span className="font-semibold">{formatINR(total)}</span>
              </div>
            ))}
            {monthly.length === 0 && <p className="text-sm text-neutral-500">No sales data yet.</p>}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200 p-5 md:col-span-2">
          <h2 className="font-semibold text-neutral-900">Best-Selling Products</h2>
          <div className="mt-4 grid sm:grid-cols-2 gap-3">
            {bestSelling.map(([name, qty], idx) => (
              <div key={name} className="flex items-center gap-3 text-sm">
                <span className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${idx < 3 ? 'bg-amber-100 text-amber-700' : 'bg-neutral-100 text-neutral-500'}`}>
                  {idx + 1}
                </span>
                <span className="flex-1 text-neutral-700">{name}</span>
                <span className="font-semibold">{qty} sold</span>
              </div>
            ))}
            {bestSelling.length === 0 && <p className="text-sm text-neutral-500">No sales data yet.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

export interface Category {
  id: string;
  category_name: string;
  slug: string;
  image_url: string | null;
  description: string;
  is_active: boolean;
}

export interface Product {
  id: string;
  category_id: string;
  product_name: string;
  description: string;
  price: number;
  image_url: string | null;
  is_vegetarian: boolean;
  is_available: boolean;
  is_featured: boolean;
}

export interface Customer {
  id: string;
  full_name: string;
  phone_number: string;
  email: string | null;
  preferred_language: 'en' | 'te' | 'hi';
  created_at: string;
}

export interface Address {
  id: string;
  customer_id: string;
  house_number: string;
  street: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  address_type: 'home' | 'work' | 'other';
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

export interface Order {
  id: string;
  order_number: string;
  customer_id: string;
  address_id: string;
  subtotal: number;
  delivery_charge: number;
  total_amount: number;
  payment_method: 'cod' | 'razorpay';
  payment_status: 'pending' | 'paid' | 'failed';
  order_status:
    | 'placed'
    | 'confirmed'
    | 'preparing'
    | 'out_for_delivery'
    | 'delivered'
    | 'cancelled';
  created_at: string;
  order_items?: OrderItem[];
  addresses?: Address | null;
}

export const CATEGORY_SLUGS = [
  'fresh-juices',
  'smoothies',
  'fruit-bowls',
  'healthy-snacks',
  'desserts',
  'special-combos',
] as const;

export function formatINR(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

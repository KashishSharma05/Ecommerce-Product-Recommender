import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface Product {
  id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  image_url: string;
  tags: string[];
  stock: number;
  created_at: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  preferences: Record<string, unknown>;
  created_at: string;
}

export interface Interaction {
  id: string;
  user_id: string;
  product_id: string;
  interaction_type: 'view' | 'click' | 'add_to_cart' | 'purchase' | 'like';
  duration_seconds: number;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface Recommendation {
  product: Product;
  score: number;
  explanation: string;
  reasons: string[];
}

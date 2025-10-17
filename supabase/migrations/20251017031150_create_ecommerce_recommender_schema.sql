/*
  # E-commerce Product Recommender Schema

  ## Overview
  This migration creates the complete database schema for an AI-powered product recommendation system
  that tracks user behavior and generates personalized recommendations with LLM explanations.

  ## New Tables
  
  ### 1. `products`
  Stores the product catalog with details needed for recommendations
  - `id` (uuid, primary key) - Unique product identifier
  - `name` (text) - Product name
  - `description` (text) - Detailed product description
  - `category` (text) - Product category for filtering
  - `price` (decimal) - Product price
  - `image_url` (text) - Product image URL
  - `tags` (text array) - Keywords for matching user preferences
  - `stock` (integer) - Available inventory
  - `created_at` (timestamptz) - Creation timestamp

  ### 2. `users`
  Stores user profiles and preferences
  - `id` (uuid, primary key) - Unique user identifier
  - `email` (text, unique) - User email
  - `name` (text) - User display name
  - `preferences` (jsonb) - User preferences and interests
  - `created_at` (timestamptz) - Registration timestamp

  ### 3. `user_interactions`
  Tracks all user behavior for recommendation engine
  - `id` (uuid, primary key) - Unique interaction identifier
  - `user_id` (uuid, foreign key) - References users table
  - `product_id` (uuid, foreign key) - References products table
  - `interaction_type` (text) - Type: 'view', 'click', 'add_to_cart', 'purchase', 'like'
  - `duration_seconds` (integer) - Time spent (for views)
  - `metadata` (jsonb) - Additional interaction context
  - `created_at` (timestamptz) - Interaction timestamp

  ### 4. `recommendations`
  Stores generated recommendations with LLM explanations
  - `id` (uuid, primary key) - Unique recommendation identifier
  - `user_id` (uuid, foreign key) - References users table
  - `product_id` (uuid, foreign key) - References products table
  - `score` (decimal) - Recommendation confidence score (0-1)
  - `explanation` (text) - LLM-generated explanation
  - `reasoning` (jsonb) - Structured reasoning data
  - `is_shown` (boolean) - Whether recommendation was displayed
  - `user_action` (text) - User response: 'clicked', 'ignored', 'purchased'
  - `created_at` (timestamptz) - Generation timestamp
  - `expires_at` (timestamptz) - Recommendation expiry

  ## Security
  - Row Level Security (RLS) enabled on all tables
  - Users can only read their own data
  - Public read access to products catalog
  - Authenticated users can track their own interactions
  - Recommendations are private to each user

  ## Indexes
  - Performance indexes on foreign keys and frequently queried columns
  - Composite indexes for common query patterns
*/

-- Create products table
CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL,
  category text NOT NULL,
  price decimal(10,2) NOT NULL CHECK (price >= 0),
  image_url text NOT NULL,
  tags text[] DEFAULT '{}',
  stock integer DEFAULT 0 CHECK (stock >= 0),
  created_at timestamptz DEFAULT now()
);

-- Create users table
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  name text NOT NULL,
  preferences jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

-- Create user_interactions table
CREATE TABLE IF NOT EXISTS user_interactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  interaction_type text NOT NULL CHECK (interaction_type IN ('view', 'click', 'add_to_cart', 'purchase', 'like')),
  duration_seconds integer DEFAULT 0,
  metadata jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

-- Create recommendations table
CREATE TABLE IF NOT EXISTS recommendations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  score decimal(3,2) NOT NULL CHECK (score >= 0 AND score <= 1),
  explanation text NOT NULL,
  reasoning jsonb DEFAULT '{}',
  is_shown boolean DEFAULT false,
  user_action text CHECK (user_action IN ('clicked', 'ignored', 'purchased', NULL)),
  created_at timestamptz DEFAULT now(),
  expires_at timestamptz DEFAULT (now() + interval '7 days')
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_user_interactions_user_id ON user_interactions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_interactions_product_id ON user_interactions(product_id);
CREATE INDEX IF NOT EXISTS idx_user_interactions_created_at ON user_interactions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_recommendations_user_id ON recommendations(user_id);
CREATE INDEX IF NOT EXISTS idx_recommendations_score ON recommendations(score DESC);
CREATE INDEX IF NOT EXISTS idx_recommendations_created_at ON recommendations(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);

-- Enable Row Level Security
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE recommendations ENABLE ROW LEVEL SECURITY;

-- Products policies: Public read access
CREATE POLICY "Anyone can view products"
  ON products FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Service role can manage products"
  ON products FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Users policies: Users can read their own profile
CREATE POLICY "Users can view own profile"
  ON users FOR SELECT
  TO authenticated
  USING (id = auth.uid());

CREATE POLICY "Users can update own profile"
  ON users FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- User interactions policies: Users can manage their own interactions
CREATE POLICY "Users can view own interactions"
  ON user_interactions FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can create own interactions"
  ON user_interactions FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Recommendations policies: Users can view their own recommendations
CREATE POLICY "Users can view own recommendations"
  ON recommendations FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can update own recommendations"
  ON recommendations FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Service role can manage recommendations"
  ON recommendations FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
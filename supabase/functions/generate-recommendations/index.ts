import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface Product {
  id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  tags: string[];
}

interface Interaction {
  product_id: string;
  interaction_type: string;
  created_at: string;
  products: Product;
}

interface RecommendationScore {
  productId: string;
  score: number;
  reasons: string[];
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get user ID from JWT
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = user.id;

    // Get user's interaction history
    const { data: interactions, error: interactionsError } = await supabase
      .from('user_interactions')
      .select('product_id, interaction_type, created_at, products(*)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (interactionsError) throw interactionsError;

    // Get all products
    const { data: allProducts, error: productsError } = await supabase
      .from('products')
      .select('*');

    if (productsError) throw productsError;

    // Calculate recommendation scores
    const scores = calculateRecommendationScores(
      interactions as Interaction[] || [],
      allProducts as Product[] || []
    );

    // Get top 5 recommendations
    const topRecommendations = scores.slice(0, 5);

    // Generate LLM explanations for each recommendation
    const recommendationsWithExplanations = await Promise.all(
      topRecommendations.map(async (rec) => {
        const product = allProducts?.find(p => p.id === rec.productId);
        if (!product) return null;

        // Call LLM explanation function
        const explanationResponse = await fetch(
          `${supabaseUrl}/functions/v1/explain-recommendation`,
          {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${supabaseKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              product,
              userInteractions: interactions,
              score: rec.score,
              reasons: rec.reasons,
            }),
          }
        );

        const { explanation } = await explanationResponse.json();

        // Store recommendation in database
        const { error: insertError } = await supabase
          .from('recommendations')
          .insert({
            user_id: userId,
            product_id: rec.productId,
            score: rec.score,
            explanation: explanation || 'Based on your browsing history',
            reasoning: { reasons: rec.reasons },
          });

        if (insertError) console.error('Error storing recommendation:', insertError);

        return {
          product,
          score: rec.score,
          explanation: explanation || 'Based on your browsing history',
          reasons: rec.reasons,
        };
      })
    );

    return new Response(
      JSON.stringify({
        recommendations: recommendationsWithExplanations.filter(r => r !== null),
        totalInteractions: interactions?.length || 0,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error generating recommendations:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

function calculateRecommendationScores(
  interactions: Interaction[],
  allProducts: Product[]
): RecommendationScore[] {
  // Weight different interaction types
  const weights = {
    purchase: 10,
    add_to_cart: 5,
    like: 4,
    click: 2,
    view: 1,
  };

  // Build user profile from interactions
  const interactedProductIds = new Set(interactions.map(i => i.product_id));
  const categoryFrequency: Record<string, number> = {};
  const tagFrequency: Record<string, number> = {};
  const priceRange = { min: 0, max: 0, sum: 0, count: 0 };

  interactions.forEach((interaction) => {
    const product = interaction.products;
    if (!product) return;

    const weight = weights[interaction.interaction_type as keyof typeof weights] || 1;

    // Category analysis
    categoryFrequency[product.category] = 
      (categoryFrequency[product.category] || 0) + weight;

    // Tag analysis
    product.tags?.forEach(tag => {
      tagFrequency[tag] = (tagFrequency[tag] || 0) + weight;
    });

    // Price analysis
    priceRange.sum += product.price;
    priceRange.count++;
    if (priceRange.min === 0 || product.price < priceRange.min) {
      priceRange.min = product.price;
    }
    if (product.price > priceRange.max) {
      priceRange.max = product.price;
    }
  });

  const avgPrice = priceRange.count > 0 ? priceRange.sum / priceRange.count : 0;

  // Score each product
  const scores: RecommendationScore[] = allProducts
    .filter(product => !interactedProductIds.has(product.id)) // Exclude already interacted
    .filter(product => product.stock > 0) // Only in-stock items
    .map(product => {
      let score = 0;
      const reasons: string[] = [];

      // Category matching
      if (categoryFrequency[product.category]) {
        const categoryScore = categoryFrequency[product.category] / 10;
        score += categoryScore;
        reasons.push(`Popular in ${product.category}`);
      }

      // Tag matching
      let tagMatchCount = 0;
      product.tags?.forEach(tag => {
        if (tagFrequency[tag]) {
          score += tagFrequency[tag] / 20;
          tagMatchCount++;
        }
      });
      if (tagMatchCount > 0) {
        reasons.push(`Matches ${tagMatchCount} of your interests`);
      }

      // Price similarity
      if (avgPrice > 0) {
        const priceDiff = Math.abs(product.price - avgPrice);
        const priceScore = Math.max(0, 1 - (priceDiff / avgPrice));
        score += priceScore * 0.5;
        if (priceScore > 0.7) {
          reasons.push('Similar price range');
        }
      }

      // Normalize score to 0-1
      const normalizedScore = Math.min(1, score / 5);

      return {
        productId: product.id,
        score: normalizedScore,
        reasons,
      };
    })
    .filter(s => s.score > 0.1) // Minimum relevance threshold
    .sort((a, b) => b.score - a.score);

  return scores;
}
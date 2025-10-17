const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface Product {
  name: string;
  description: string;
  category: string;
  price: number;
  tags: string[];
}

interface Interaction {
  product_id: string;
  interaction_type: string;
  products: {
    name: string;
    category: string;
  };
}

interface RequestBody {
  product: Product;
  userInteractions: Interaction[];
  score: number;
  reasons: string[];
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { product, userInteractions, score, reasons }: RequestBody = await req.json();

    // Build user behavior summary
    const interactionSummary = buildInteractionSummary(userInteractions);
    
    // Generate LLM explanation
    const explanation = await generateExplanation(product, interactionSummary, score, reasons);

    return new Response(
      JSON.stringify({ explanation }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error generating explanation:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

function buildInteractionSummary(interactions: Interaction[]): string {
  if (!interactions || interactions.length === 0) {
    return 'No previous interactions';
  }

  const categories: Record<string, number> = {};
  const interactionTypes: Record<string, number> = {};
  const products: string[] = [];

  interactions.slice(0, 10).forEach(interaction => {
    if (interaction.products) {
      categories[interaction.products.category] = 
        (categories[interaction.products.category] || 0) + 1;
      
      if (products.length < 5) {
        products.push(interaction.products.name);
      }
    }
    
    interactionTypes[interaction.interaction_type] = 
      (interactionTypes[interaction.interaction_type] || 0) + 1;
  });

  const topCategories = Object.entries(categories)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([cat]) => cat);

  return `User has shown interest in ${topCategories.join(', ')} categories. Recent interactions include: ${products.join(', ')}.`;
}

async function generateExplanation(
  product: Product,
  interactionSummary: string,
  score: number,
  reasons: string[]
): Promise<string> {
  // Build a structured prompt for LLM
  const prompt = `You are a helpful e-commerce recommendation assistant. Generate a personalized, friendly explanation for why we're recommending this product to the user.

Product Details:
- Name: ${product.name}
- Category: ${product.category}
- Description: ${product.description}
- Price: $${product.price}
- Tags: ${product.tags?.join(', ') || 'None'}

User Behavior:
${interactionSummary}

Recommendation Factors:
${reasons.join(', ')}

Confidence Score: ${(score * 100).toFixed(0)}%

Generate a concise, engaging explanation (2-3 sentences) explaining why this product is recommended based on their behavior. Be specific and personalized. Start directly with the explanation without preamble.`;

  // Use a simple LLM approach (you can replace this with actual LLM API calls)
  // For now, we'll create intelligent rule-based explanations
  const explanation = createRuleBasedExplanation(product, interactionSummary, reasons, score);
  
  return explanation;
}

function createRuleBasedExplanation(
  product: Product,
  interactionSummary: string,
  reasons: string[],
  score: number
): string {
  const explanations: string[] = [];

  // High confidence recommendations
  if (score > 0.7) {
    explanations.push(`We highly recommend the ${product.name} for you.`);
  } else if (score > 0.5) {
    explanations.push(`The ${product.name} might be perfect for you.`);
  } else {
    explanations.push(`You might like the ${product.name}.`);
  }

  // Add reason-based context
  if (reasons.length > 0) {
    const primaryReason = reasons[0];
    if (primaryReason.includes('Popular in')) {
      explanations.push(`This ${product.category} item aligns with your browsing interests.`);
    } else if (primaryReason.includes('Matches')) {
      explanations.push(`It matches several of your preferences and interests.`);
    } else if (primaryReason.includes('Similar price')) {
      explanations.push(`It's in your preferred price range.`);
    }
  }

  // Add product-specific highlight
  if (product.tags && product.tags.length > 0) {
    const topTag = product.tags[0];
    explanations.push(`Great for ${topTag} enthusiasts.`);
  } else {
    explanations.push(`A popular choice in the ${product.category} category.`);
  }

  return explanations.join(' ');
}
import { useEffect, useState } from 'react';
import { Sparkles, TrendingUp, RefreshCw } from 'lucide-react';
import { supabase, Recommendation } from '../lib/supabase';
import { ProductCard } from './ProductCard';

interface RecommendationsDashboardProps {
  userId: string;
  onInteraction: (productId: string, type: 'view' | 'click' | 'add_to_cart' | 'like') => void;
}

export function RecommendationsDashboard({ userId, onInteraction }: RecommendationsDashboardProps) {
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(false);
  const [totalInteractions, setTotalInteractions] = useState(0);

  const generateRecommendations = async () => {
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        console.error('No active session');
        return;
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-recommendations`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error('Failed to generate recommendations');
      }

      const data = await response.json();
      setRecommendations(data.recommendations || []);
      setTotalInteractions(data.totalInteractions || 0);
    } catch (error) {
      console.error('Error generating recommendations:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userId) {
      generateRecommendations();
    }
  }, [userId]);

  if (recommendations.length === 0 && !loading) {
    return (
      <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-8 text-center border border-blue-100">
        <Sparkles className="w-12 h-12 text-blue-600 mx-auto mb-4" />
        <h3 className="text-xl font-semibold text-gray-900 mb-2">
          Start Exploring to Get Recommendations
        </h3>
        <p className="text-gray-600 mb-4">
          Browse products below to help us understand your preferences and generate personalized recommendations.
        </p>
        <button
          onClick={generateRecommendations}
          disabled={loading}
          className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors inline-flex items-center gap-2 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Generating...' : 'Refresh Recommendations'}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Recommended For You</h2>
            <p className="text-sm text-gray-600">
              Based on {totalInteractions} interaction{totalInteractions !== 1 ? 's' : ''}
            </p>
          </div>
        </div>
        <button
          onClick={generateRecommendations}
          disabled={loading}
          className="bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors inline-flex items-center gap-2 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-lg shadow-sm animate-pulse">
              <div className="aspect-square bg-gray-200" />
              <div className="p-4 space-y-3">
                <div className="h-4 bg-gray-200 rounded w-3/4" />
                <div className="h-3 bg-gray-200 rounded w-full" />
                <div className="h-3 bg-gray-200 rounded w-2/3" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {recommendations.map((rec) => (
            <ProductCard
              key={rec.product.id}
              product={rec.product}
              onInteraction={onInteraction}
              showExplanation={true}
              explanation={rec.explanation}
              score={rec.score}
            />
          ))}
        </div>
      )}
    </div>
  );
}

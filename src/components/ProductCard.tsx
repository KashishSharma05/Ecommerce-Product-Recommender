import { ShoppingCart, Heart, Eye } from 'lucide-react';
import { Product } from '../lib/supabase';

interface ProductCardProps {
  product: Product;
  onInteraction: (productId: string, type: 'view' | 'click' | 'add_to_cart' | 'like') => void;
  showExplanation?: boolean;
  explanation?: string;
  score?: number;
}

export function ProductCard({ product, onInteraction, showExplanation, explanation, score }: ProductCardProps) {
  return (
    <div
      className="bg-white rounded-lg shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden border border-gray-100 flex flex-col h-full"
      onMouseEnter={() => onInteraction(product.id, 'view')}
    >
      <div className="relative aspect-square overflow-hidden bg-gray-50">
        <img
          src={product.image_url}
          alt={product.name}
          className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />
        {score && (
          <div className="absolute top-2 right-2 bg-blue-600 text-white px-2 py-1 rounded-full text-xs font-semibold">
            {Math.round(score * 100)}% Match
          </div>
        )}
        <button
          onClick={() => onInteraction(product.id, 'like')}
          className="absolute top-2 left-2 bg-white/90 backdrop-blur-sm p-2 rounded-full hover:bg-red-50 transition-colors"
          aria-label="Like product"
        >
          <Heart className="w-4 h-4 text-gray-700 hover:text-red-500 transition-colors" />
        </button>
      </div>

      <div className="p-4 flex flex-col flex-1">
        <div className="flex-1">
          <div className="flex items-start justify-between gap-2 mb-2">
            <h3 className="font-semibold text-gray-900 line-clamp-2">{product.name}</h3>
          </div>

          <p className="text-sm text-gray-600 mb-3 line-clamp-2">{product.description}</p>

          <div className="flex flex-wrap gap-1 mb-3">
            <span className="text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded">
              {product.category}
            </span>
            {product.tags?.slice(0, 2).map((tag) => (
              <span key={tag} className="text-xs bg-blue-50 text-blue-700 px-2 py-1 rounded">
                {tag}
              </span>
            ))}
          </div>

          {showExplanation && explanation && (
            <div className="mb-3 p-3 bg-blue-50 rounded-lg border border-blue-100">
              <p className="text-sm text-blue-900 leading-relaxed">{explanation}</p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between mt-auto pt-3 border-t border-gray-100">
          <div>
            <p className="text-2xl font-bold text-gray-900">${product.price.toFixed(2)}</p>
            <p className="text-xs text-gray-500">{product.stock} in stock</p>
          </div>
          <button
            onClick={() => onInteraction(product.id, 'add_to_cart')}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 font-medium"
          >
            <ShoppingCart className="w-4 h-4" />
            Add
          </button>
        </div>
      </div>
    </div>
  );
}

import { ProductLookup } from '../api/pos';
import { matchesProductQuery } from '../../../shared/utils/productSearch';

export function filterProducts<T extends ProductLookup>(
  products: T[],
  query: string,
  categoryId: string | null,
): T[] {
  return products.filter((product) => {
    if (categoryId && product.category_id !== categoryId) return false;
    return matchesProductQuery(product, query);
  });
}

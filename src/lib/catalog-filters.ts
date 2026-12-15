import type { CatalogProduct } from "./catalog";

/**
 * Filters the catalogue by the category's stored slug.
 *
 * The product only carries the category's display name, so matching on a
 * re-derived slug from that name breaks the moment an admin edits the slug in
 * `/admin/categories`. Always compare against `categorySlug`.
 */
export function filterByCategory(
  products: CatalogProduct[],
  categorySlug: string | undefined,
): CatalogProduct[] {
  if (!categorySlug) return products;
  return products.filter((p) => p.categorySlug === categorySlug);
}

export const CATALOG_PRICE_BANDS: { id: string; label: string; min: number; max?: number }[] = [
  { id: "under-200", label: "Under $200", min: 0, max: 200 },
  { id: "200-500", label: "$200-$500", min: 200, max: 500 },
  { id: "500-1000", label: "$500-$1,000", min: 500, max: 1000 },
  { id: "1000-plus", label: "$1,000+", min: 1000 },
];

export type CatalogPriceBand = (typeof CATALOG_PRICE_BANDS)[number];

export function matchesPriceBucket(price: number, bucketId: string): boolean {
  const bucket = CATALOG_PRICE_BANDS.find((item) => item.id === bucketId);
  return Boolean(bucket && price >= bucket.min && (bucket.max === undefined || price < bucket.max));
}

export function catalogPriceBuckets(products: CatalogProduct[]) {
  return CATALOG_PRICE_BANDS.map((bucket) => ({
    ...bucket,
    count: products.filter((product) => matchesPriceBucket(product.price, bucket.id)).length,
  })).filter((bucket) => bucket.count > 0);
}

export function catalogBrandFacets(products: CatalogProduct[]) {
  const counts = new Map<string, number>();
  for (const product of products) {
    if (product.brand) counts.set(product.brand, (counts.get(product.brand) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function filterCatalogFacets(
  products: CatalogProduct[],
  filters: {
    category?: string;
    brands?: string[];
    colors?: string[];
    price?: string;
    savedIds?: string[];
    savedOnly?: boolean;
  },
): CatalogProduct[] {
  return products.filter((product) => {
    if (filters.category && product.categorySlug !== filters.category) return false;
    if (filters.brands?.length && !filters.brands.includes(product.brand ?? "")) return false;
    if (filters.price && !matchesPriceBucket(product.price, filters.price)) return false;
    if (
      filters.colors?.length &&
      !colorsForProduct(product).some((color) => filters.colors?.includes(color))
    )
      return false;
    if (filters.savedOnly && !filters.savedIds?.includes(product.id)) return false;
    return true;
  });
}

export function colorsForProduct(product: CatalogProduct): string[] {
  const values =
    product.specs
      ?.filter((spec) => /colou?r/i.test(spec.label))
      .flatMap((spec) => spec.value.split(/[/,&]+/)) ?? [];
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

export function catalogColorFacets(products: CatalogProduct[]) {
  const counts = new Map<string, number>();
  for (const product of products) {
    for (const color of colorsForProduct(product)) counts.set(color, (counts.get(color) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

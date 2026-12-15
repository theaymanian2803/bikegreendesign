import { useMemo, useState } from "react";
import { Filter } from "lucide-react";

import type { CatalogCategory, CatalogProduct } from "@/lib/catalog";
import { catalogBrandFacets, catalogColorFacets, catalogPriceBuckets } from "@/lib/catalog-filters";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const CHOICE_BASE = "flex w-full items-center justify-between rounded px-2 py-2 text-left text-sm";
const CHOICE_ACTIVE = "bg-secondary text-secondary-foreground";
const CHOICE_IDLE = "hover:bg-surface";

export type ShopFilterPatch = {
  category?: string;
  brands?: string[];
  colors?: string[];
  price?: string;
  savedOnly?: boolean;
};

export function ShopFilters({
  categories,
  products,
  category,
  brands,
  colors,
  price,
  savedOnly,
  savedCount,
  resultCount,
  onChange,
}: {
  categories: CatalogCategory[];
  products: CatalogProduct[];
  category?: string;
  brands: string[];
  colors: string[];
  price?: string;
  savedOnly: boolean;
  savedCount: number;
  resultCount: number;
  onChange: (patch: ShopFilterPatch) => void;
}) {
  const [open, setOpen] = useState(false);
  const brandCounts = useMemo(() => catalogBrandFacets(products), [products]);
  const colorCounts = useMemo(() => catalogColorFacets(products), [products]);
  const priceOptions = useMemo(() => catalogPriceBuckets(products), [products]);
  const selectedFacetCount =
    Number(brands.length > 0) +
    Number(colors.length > 0) +
    Number(Boolean(price)) +
    Number(savedOnly);

  function toggleBrand(brand: string) {
    onChange({
      brands: brands.includes(brand) ? brands.filter((item) => item !== brand) : [...brands, brand],
    });
  }

  function toggleColor(color: string) {
    onChange({
      colors: colors.includes(color) ? colors.filter((item) => item !== color) : [...colors, color],
    });
  }

  function clearAll() {
    onChange({ category: "", brands: [], colors: [], price: "", savedOnly: false });
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          className="inline-flex min-h-10 shrink-0 items-center gap-2 border border-border bg-background px-3 text-xs font-bold uppercase tracking-wide text-ink transition-colors hover:border-primary"
          aria-label={selectedFacetCount ? "Filters, " + selectedFacetCount + " active" : "Filters"}
        >
          <Filter className="size-4" /> Filters
          {selectedFacetCount ? (
            <span className="flex size-5 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">
              {selectedFacetCount}
            </span>
          ) : null}
        </button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="flex w-full max-w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b border-border p-6 pr-14 text-left">
          <SheetTitle className="font-display text-xl text-ink">Filter the shop</SheetTitle>
          <p className="text-xs text-muted-foreground">Changes apply as you choose them.</p>
        </SheetHeader>
        <div className="flex-1 space-y-7 overflow-y-auto p-6">
          <fieldset>
            <legend className="text-xs font-bold uppercase tracking-wide text-ink">Category</legend>
            <div className="mt-3 space-y-1">
              <button
                type="button"
                aria-pressed={!category}
                onClick={() => onChange({ category: "" })}
                className={CHOICE_BASE + " " + (!category ? CHOICE_ACTIVE : CHOICE_IDLE)}
              >
                <span>Everything</span>
                <span>{products.length}</span>
              </button>
              {categories
                .filter((item) => item.count > 0)
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={category === item.slug}
                    onClick={() => onChange({ category: item.slug })}
                    className={
                      CHOICE_BASE + " " + (category === item.slug ? CHOICE_ACTIVE : CHOICE_IDLE)
                    }
                  >
                    <span>{item.name}</span>
                    <span>{item.count}</span>
                  </button>
                ))}
            </div>
          </fieldset>

          {brandCounts.length ? (
            <fieldset>
              <legend className="text-xs font-bold uppercase tracking-wide text-ink">Brand</legend>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {brandCounts.map(({ name: brand, count }) => {
                  const selected = brands.includes(brand);
                  return (
                    <button
                      key={brand}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleBrand(brand)}
                      className={
                        "flex min-h-10 items-center justify-between gap-2 border px-2 text-left text-xs " +
                        (selected
                          ? "border-secondary bg-secondary text-secondary-foreground"
                          : "border-border hover:border-primary")
                      }
                    >
                      <span className="truncate">{brand}</span>
                      <span>{count}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ) : null}

          {colorCounts.length ? (
            <fieldset>
              <legend className="text-xs font-bold uppercase tracking-wide text-ink">Colour</legend>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {colorCounts.map(({ name: color, count }) => {
                  const selected = colors.includes(color);
                  return (
                    <button
                      key={color}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleColor(color)}
                      className={
                        "flex min-h-10 items-center justify-between gap-2 border px-2 text-left text-xs " +
                        (selected
                          ? "border-secondary bg-secondary text-secondary-foreground"
                          : "border-border hover:border-primary")
                      }
                    >
                      <span className="truncate">{color}</span>
                      <span>{count}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ) : null}

          {priceOptions.length ? (
            <fieldset>
              <legend className="text-xs font-bold uppercase tracking-wide text-ink">Price</legend>
              <div className="mt-3 space-y-1">
                {priceOptions.map((bucket) => (
                  <button
                    key={bucket.id}
                    type="button"
                    aria-pressed={price === bucket.id}
                    onClick={() => onChange({ price: price === bucket.id ? "" : bucket.id })}
                    className={
                      CHOICE_BASE + " " + (price === bucket.id ? CHOICE_ACTIVE : CHOICE_IDLE)
                    }
                  >
                    <span>{bucket.label}</span>
                    <span>{bucket.count}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          ) : null}

          <fieldset>
            <legend className="text-xs font-bold uppercase tracking-wide text-ink">
              Saved items
            </legend>
            <button
              type="button"
              aria-pressed={savedOnly}
              onClick={() => onChange({ savedOnly: !savedOnly })}
              className={CHOICE_BASE + " mt-3 " + (savedOnly ? CHOICE_ACTIVE : CHOICE_IDLE)}
            >
              <span>Only show saved items</span>
              <span>{savedCount}</span>
            </button>
          </fieldset>
        </div>
        <div className="grid gap-2 border-t border-border p-4 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="btn-brand min-h-11 w-full"
          >
            Show {resultCount} {resultCount === 1 ? "item" : "items"}
          </button>
          <button
            type="button"
            onClick={clearAll}
            className="min-h-11 border border-border px-4 text-xs font-bold uppercase tracking-wide text-ink hover:bg-surface"
          >
            Clear all filters
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

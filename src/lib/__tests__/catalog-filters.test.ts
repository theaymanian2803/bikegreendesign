import { describe, expect, it } from "vitest";

import {
  catalogBrandFacets,
  catalogColorFacets,
  catalogPriceBuckets,
  filterByCategory,
  filterCatalogFacets,
} from "../catalog-filters";
import type { CatalogProduct } from "../catalog";

function product(id: string, categorySlug: string): CatalogProduct {
  return {
    id,
    name: id,
    price: 1,
    rating: 5,
    image: "",
    category: "Display name",
    categorySlug,
    brand: id === "c" ? "South" : "North",
    description: "",
  };
}

describe("filterByCategory", () => {
  const products = [product("a", "bicycle-parts"), product("b", "mountain-bikes")];

  it("returns everything when no slug is requested", () => {
    expect(filterByCategory(products, undefined)).toHaveLength(2);
    expect(filterByCategory(products, "")).toHaveLength(2);
  });

  it("matches the stored slug, not the display name", () => {
    expect(filterByCategory(products, "bicycle-parts").map((p) => p.id)).toEqual(["a"]);
    expect(filterByCategory(products, "mountain-bikes").map((p) => p.id)).toEqual(["b"]);
  });

  it("returns an empty list for a slug that matches nothing", () => {
    expect(filterByCategory(products, "parts")).toEqual([]);
  });
});

describe("catalog facets", () => {
  const products = [
    { ...product("a", "bikes"), price: 180 },
    { ...product("b", "bikes"), price: 450 },
    { ...product("c", "parts"), price: 1200 },
  ];

  it("derives only non-empty price bands and brand counts", () => {
    expect(catalogPriceBuckets(products).map(({ id, count }) => [id, count])).toEqual([
      ["under-200", 1],
      ["200-500", 1],
      ["1000-plus", 1],
    ]);
    expect(catalogBrandFacets(products)).toEqual([
      { name: "North", count: 2 },
      { name: "South", count: 1 },
    ]);
  });

  it("combines the URL-backed category, brand and price facets", () => {
    expect(
      filterCatalogFacets(products, { category: "bikes", brands: ["North"], price: "200-500" }).map(
        (p) => p.id,
      ),
    ).toEqual(["b"]);
  });

  it("derives colour facets from existing product specs and filters saved items", () => {
    const coloured = [
      { ...product("a", "bikes"), specs: [{ label: "Colour", value: "Matte Black / Red" }] },
      { ...product("b", "bikes"), specs: [{ label: "Color", value: "Matte Black" }] },
    ];
    expect(catalogColorFacets(coloured)).toEqual([
      { name: "Matte Black", count: 2 },
      { name: "Red", count: 1 },
    ]);
    expect(filterCatalogFacets(coloured, { colors: ["Red"] }).map((p) => p.id)).toEqual(["a"]);
    expect(
      filterCatalogFacets(coloured, { savedOnly: true, savedIds: ["b"] }).map((p) => p.id),
    ).toEqual(["b"]);
  });
});

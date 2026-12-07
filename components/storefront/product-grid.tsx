"use client";

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import type { Product } from "@/types";
import { ProductCard } from "@/components/storefront/product-card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LayoutGrid, List, X, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import Link from "next/link";
import {
  SORT_OPTIONS,
  getSortLabel,
  type ActiveChip,
} from "@/hooks/use-product-filters";

interface ProductGridProps {
  products: Product[];
  totalCount?: number;
  defaultView?: "grid" | "list";
  activeChips?: ActiveChip[];
  onRemoveChip?: (chip: ActiveChip) => void;
  onClearAll?: () => void;
  sortValue?: string;
  onSortChange?: (value: string) => void;
  /** Hide the sort control (used when mobile bottom bar owns sort) */
  hideSortOnMobile?: boolean;
  /** Incrementally render the supplied product list as the user scrolls. */
  infiniteScroll?: boolean;
  initialBatchSize?: number;
}

const VIEW_STORAGE_KEY = "plp-view-mode";

function getStoredView(): "grid" | "list" | null {
  if (typeof window === "undefined") return null;
  try {
    const v = localStorage.getItem(VIEW_STORAGE_KEY);
    if (v === "grid" || v === "list") return v;
  } catch {
    // ignore
  }
  return null;
}

export function ProductGrid({
  products,
  defaultView = "grid",
  activeChips = [],
  onRemoveChip,
  onClearAll,
  sortValue,
  onSortChange,
  hideSortOnMobile = false,
  infiniteScroll = false,
  initialBatchSize = 12,
}: ProductGridProps) {
  // View toggle with localStorage persistence
  const [view, setView] = useState<"grid" | "list">(defaultView);
  const [compareSelected, setCompareSelected] = useState<string[]>([]);

  // Hydrate from localStorage on mount
  useEffect(() => {
    const stored = getStoredView();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the saved view from localStorage after mount
    if (stored) setView(stored);
  }, []);

  // Persist view changes
  function handleViewChange(v: "grid" | "list") {
    setView(v);
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, v);
    } catch {
      /* ignore */
    }
  }

  // Sort is handled externally via the hook, but we also support internal sort for
  // backward-compat with the /products page. If sortValue is provided, use external sort.
  const [internalSort, setInternalSort] = useState("popular");
  const effectiveSort = sortValue ?? internalSort;

  const sorted = useMemo(() => {
    // If sort is handled externally (sortValue + products already sorted), just pass through
    if (sortValue !== undefined) return products;
    // Otherwise sort internally
    return [...products].sort((a, b) => {
      switch (internalSort) {
        case "price-asc":
          return (a.salePrice ?? a.price) - (b.salePrice ?? b.price);
        case "price-desc":
          return (b.salePrice ?? b.price) - (a.salePrice ?? a.price);
        case "newest":
          return (
            new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime()
          );
        case "rating":
          return b.rating - a.rating;
        default:
          return b.reviewCount - a.reviewCount;
      }
    });
  }, [products, sortValue, internalSort]);

  const datasetKey = useMemo(() => sorted.map((product) => product.id).join("|"), [sorted]);
  const [batchState, setBatchState] = useState({ key: "", count: initialBatchSize });
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const pendingKeyRef = useRef<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const visibleCount = infiniteScroll
    ? batchState.key === datasetKey ? batchState.count : initialBatchSize
    : sorted.length;
  const displayed = infiniteScroll ? sorted.slice(0, visibleCount) : sorted;
  const hasMore = visibleCount < sorted.length;
  const isLoadingMore = pendingKey === datasetKey;

  useEffect(() => () => {
    if (loadTimerRef.current) clearTimeout(loadTimerRef.current);
    if (pendingKeyRef.current === datasetKey) pendingKeyRef.current = null;
  }, [datasetKey]);

  const loadMore = useCallback(() => {
    if (!infiniteScroll || !hasMore || isLoadingMore || pendingKeyRef.current === datasetKey) return;
    pendingKeyRef.current = datasetKey;
    setPendingKey(datasetKey);
    loadTimerRef.current = setTimeout(() => {
      if (pendingKeyRef.current !== datasetKey) return;
      setBatchState({
        key: datasetKey,
        count: Math.min(visibleCount + initialBatchSize, sorted.length),
      });
      pendingKeyRef.current = null;
      setPendingKey((current) => current === datasetKey ? null : current);
    }, 100);
  }, [datasetKey, hasMore, infiniteScroll, initialBatchSize, isLoadingMore, sorted.length, visibleCount]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!infiniteScroll || !hasMore || !sentinel || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) loadMore(); },
      { rootMargin: "500px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, infiniteScroll, loadMore]);

  function handleCompareToggle(productId: string) {
    setCompareSelected((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : prev.length < 4
          ? [...prev, productId]
          : prev,
    );
  }

  function handleSortChange(v: string | null) {
    if (!v) return;
    if (onSortChange) {
      onSortChange(v);
    } else {
      setInternalSort(v);
    }
  }

  const displayCount = displayed.length;

  return (
    <div className="flex flex-col gap-4">
      {/* Applied filter chips */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 overflow-x-auto scrollbar-none lg:overflow-visible">
          {activeChips.map((chip) => (
            <Badge
              key={`${chip.type}-${chip.value}`}
              variant="secondary"
              className="shrink-0 gap-1.5 rounded-full pr-1"
            >
              {chip.label}
              <button
                onClick={() => onRemoveChip?.(chip)}
                className="ml-0.5 rounded-full p-0.5 hover:bg-muted-foreground/20 transition-colors"
                aria-label={`Remove ${chip.label} filter`}
              >
                <X className="size-3" />
              </button>
            </Badge>
          ))}
          <button
            onClick={onClearAll}
            className="shrink-0 text-xs font-medium text-primary hover:underline"
          >
            Clear all
          </button>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Showing {displayed.length} product
          {displayCount !== 1 ? "s" : ""}
        </p>
        <div className={cn("flex items-center gap-2", hideSortOnMobile && "hidden lg:flex")}>
          <span className="text-sm text-muted-foreground whitespace-nowrap">Sort by:</span>
          <Select value={effectiveSort} onValueChange={handleSortChange}>
            <SelectTrigger className="w-48">
              <SelectValue>{getSortLabel(effectiveSort)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex rounded-xl border border-border">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant={view === "grid" ? "secondary" : "ghost"}
                    size="icon"
                    className="rounded-r-none"
                    onClick={() => handleViewChange("grid")}
                    aria-label="Grid view"
                  >
                    <LayoutGrid className="size-4" />
                  </Button>
                }
              />
              <TooltipContent>Grid view</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant={view === "list" ? "secondary" : "ghost"}
                    size="icon"
                    className="rounded-l-none"
                    onClick={() => handleViewChange("list")}
                    aria-label="List view"
                  >
                    <List className="size-4" />
                  </Button>
                }
              />
              <TooltipContent>List view</TooltipContent>
            </Tooltip>
          </div>
        </div>
      </div>

      {displayed.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-lg text-muted-foreground">
            No products match your filters.
          </p>
          {onClearAll && (
            <Button variant="outline" className="mt-4" onClick={onClearAll}>
              Clear all filters
            </Button>
          )}
        </div>
      ) : view === "grid" ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {displayed.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              view="grid"
              showCompare
              isCompareSelected={compareSelected.includes(product.id)}
              onCompareToggle={handleCompareToggle}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {displayed.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              view="list"
            />
          ))}
        </div>
      )}

      {infiniteScroll && sorted.length > 0 && (
        <div className="flex min-h-12 flex-col items-center justify-center gap-2 py-4" aria-live="polite">
          {hasMore ? (
            <>
              <div ref={sentinelRef} className="h-1 w-full" aria-hidden="true" />
              {isLoadingMore ? (
                <p role="status" className="text-sm text-muted-foreground">Loading more products…</p>
              ) : (
                <button
                  type="button"
                  onClick={loadMore}
                  className="rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Load more products
                </button>
              )}
            </>
          ) : (
            <p role="status" className="text-sm text-muted-foreground">You’ve reached the end of the results.</p>
          )}
        </div>
      )}

      {/* Floating compare bar */}
      {compareSelected.length >= 2 && (
        <div className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/80 shadow-lg animate-fade-in-up">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <Badge variant="secondary" className="text-sm font-semibold">
                {compareSelected.length}
              </Badge>
              <span className="text-sm font-medium text-foreground">
                product{compareSelected.length !== 1 ? "s" : ""} selected
              </span>
              <button
                onClick={() => setCompareSelected([])}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                Clear
              </button>
            </div>
            <Button
              size="sm"
              render={<Link href="/contact" />}
            >
              Ask about selected rugs
              <ArrowRight className="ml-2 size-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

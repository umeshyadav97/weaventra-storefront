"use client";

import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ShoppingCart, Heart, LoaderCircle } from "lucide-react";
import { QuantitySelector } from "@/components/storefront/quantity-selector";
import { cn } from "@/lib/utils";
import { useCart } from "@/context/cart-context";
import { useWishlist } from "@/context/wishlist-context";
import type { Product } from "@/types";

interface PdpActionsProps {
  product: Product;
  selectedSizeLabel?: string | null;
  sizeSelectorId?: string;
}

export function PdpActions({
  product,
  selectedSizeLabel,
  sizeSelectorId,
}: PdpActionsProps) {
  const { addItem } = useCart();
  const { isInWishlist, toggle: toggleWishlist } = useWishlist();
  const wishActive = isInWishlist(product.id);
  const [quantity, setQuantity] = useState(1);
  const [addedToCart, setAddedToCart] = useState(false);
  const [isAdding, setIsAdding] = useState(false);

  function handleAddToCart() {
    if (isAdding) return;
    addItem(product, quantity);
    setAddedToCart(true);
    setIsAdding(true);
    setTimeout(() => setIsAdding(false), 450);
    setTimeout(() => setAddedToCart(false), 2000);
  }

  function handleWishlistToggle() {
    toggleWishlist(product);
  }

  return (
    <div className="flex w-full min-w-0 items-center gap-2 sm:gap-3">
      <QuantitySelector
        min={1}
        max={product.stock}
        defaultValue={1}
        onChange={setQuantity}
        compact
      />
      <Button
        size="lg"
        className="w-0 min-w-0 flex-1 shrink rounded-full px-2 text-sm sm:w-auto sm:flex-[3] sm:px-5 sm:text-base"
        disabled={product.stock === 0 || isAdding}
        onClick={handleAddToCart}
      >
        {isAdding ? (
          <>
            <ShoppingCart className="mr-1 size-4 sm:mr-2 sm:size-5" />
            <span className="sm:hidden">Adding</span>
            <span className="hidden sm:inline">Adding to Cart</span>
            <LoaderCircle className="ml-1 size-4 animate-spin sm:ml-2" aria-hidden="true" />
          </>
        ) : addedToCart ? (
          <>
            <svg
              className="mr-1 size-4 sm:mr-2 sm:size-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
            Added to Cart
          </>
        ) : (
          <>
            <ShoppingCart className="mr-2 size-5" />
            {product.stock === 0 ? "Out of Stock" : "Add to Cart"}
          </>
        )}
      </Button>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="outline"
              size="icon"
              className="size-10 shrink-0 sm:size-11"
              aria-label={
                wishActive ? "Remove from wishlist" : "Add to wishlist"
              }
              onClick={handleWishlistToggle}
            >
              <Heart
                className={cn(
                  "size-5",
                  wishActive && "fill-primary text-primary",
                )}
              />
            </Button>
          }
        />
        <TooltipContent>
          {wishActive ? "Remove from wishlist" : "Add to wishlist"}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}

interface MobileStickyCartProps {
  product: Product;
  visible: boolean;
  selectedSizeLabel?: string | null;
  sizeSelectorId?: string;
}

export function MobileStickyCart({
  product,
  visible,
  selectedSizeLabel,
  sizeSelectorId,
}: MobileStickyCartProps) {
  const { addItem } = useCart();
  const [addedToCart, setAddedToCart] = useState(false);
  const [isAdding, setIsAdding] = useState(false);

  const handleAddToCart = useCallback(() => {
    if (isAdding) return;
    // If product has sizes but none selected, scroll to the size selector
    const hasSizes = product.variants.some((v) => v.type === "size");
    if (hasSizes && !selectedSizeLabel && sizeSelectorId) {
      const el = document.getElementById(sizeSelectorId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }

    addItem(product);
    setAddedToCart(true);
    setIsAdding(true);
    setTimeout(() => setIsAdding(false), 450);
    setTimeout(() => setAddedToCart(false), 2000);
  }, [product, selectedSizeLabel, sizeSelectorId, addItem, isAdding]);

  if (!visible || product.stock === 0) return null;

  const displayPrice = product.salePrice ?? product.price;

  // Build label text: "Size M . $168.00" or just "$168.00"
  const priceText = `$${displayPrice.toFixed(2)}`;

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background/95 p-2 backdrop-blur md:hidden sm:p-3 transition-transform duration-300">
      <div className="mx-auto flex w-full min-w-0 max-w-7xl items-center gap-2">
        <div className="flex min-w-0 shrink-0 flex-col">
          {selectedSizeLabel ? (
            <span className="max-w-24 truncate text-xs text-muted-foreground sm:text-sm">
              Size {selectedSizeLabel}
            </span>
          ) : null}
          {product.salePrice ? (
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-foreground sm:text-lg">
                {priceText}
              </span>
              <span className="text-[10px] text-muted-foreground line-through sm:text-xs">
                ${product.price.toFixed(2)}
              </span>
            </div>
          ) : (
            <span className="text-sm font-bold text-foreground sm:text-lg">
              {priceText}
            </span>
          )}
        </div>
        <Button
          size="lg"
          className="w-0 min-w-0 flex-1 shrink rounded-full px-2 text-sm sm:px-5 sm:text-base"
          disabled={isAdding}
          onClick={handleAddToCart}
        >
          {isAdding ? (
            <>
              <ShoppingCart className="mr-1 size-4 sm:mr-2" />
              <span className="sm:hidden">Adding</span>
              <span className="hidden sm:inline">Adding to Cart</span>
              <LoaderCircle className="ml-1 size-4 animate-spin sm:ml-2" aria-hidden="true" />
            </>
          ) : addedToCart ? (
            <>
              <svg
                className="mr-2 size-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Added
            </>
          ) : (
            <>
              <ShoppingCart className="mr-2 size-4" />
              Add to Cart
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

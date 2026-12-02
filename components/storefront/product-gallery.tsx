"use client";

import { useState, useCallback } from "react";
import Zoom from "react-medium-image-zoom";
import "react-medium-image-zoom/dist/styles.css";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface ProductGalleryProps {
  images: string[];
}

export function ProductGallery({ images }: ProductGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [imageAspectRatios, setImageAspectRatios] = useState<
    Record<string, number>
  >({});

  const galleryImages = [...new Set(images.filter(Boolean))];
  const activeIndex = Math.min(
    selectedIndex,
    Math.max(0, galleryImages.length - 1),
  );

  const goNext = useCallback(() => {
    if (galleryImages.length === 0) return;
    setSelectedIndex((activeIndex + 1) % galleryImages.length);
  }, [activeIndex, galleryImages.length]);

  const goPrev = useCallback(() => {
    if (galleryImages.length === 0) return;
    setSelectedIndex(
      (activeIndex - 1 + galleryImages.length) % galleryImages.length,
    );
  }, [activeIndex, galleryImages.length]);

  if (galleryImages.length === 0) {
    return (
      <div
        className="aspect-square rounded-md bg-muted"
        aria-label="No product images available"
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        className="group relative w-full overflow-hidden rounded-md bg-muted"
        style={{
          aspectRatio: imageAspectRatios[galleryImages[activeIndex]] ?? "3 / 2",
        }}
      >
        <div className="relative h-full w-full">
          {galleryImages.map((image, index) => (
            <div
              key={index}
              className={cn(
                "absolute inset-0 transition-opacity duration-500",
                activeIndex === index ? "opacity-100 z-10" : "opacity-0 z-0",
              )}
            >
              <div className="h-full w-full [&_[data-rmiz]]:h-full [&_[data-rmiz]]:w-full [&_[data-rmiz-content]]:flex [&_[data-rmiz-content]]:h-full [&_[data-rmiz-content]]:w-full [&_[data-rmiz-content]]:items-center [&_[data-rmiz-content]]:justify-center">
                <Zoom zoomMargin={40}>
                  <img
                    src={image}
                    alt={`Product image ${index + 1}`}
                    className="block h-full w-full cursor-zoom-in object-contain transition-transform ease-out duration-700 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    onLoad={(event) => {
                      const { naturalWidth, naturalHeight } =
                        event.currentTarget;
                      if (naturalWidth > 0 && naturalHeight > 0) {
                        setImageAspectRatios((ratios) => ({
                          ...ratios,
                          [image]: naturalWidth / naturalHeight,
                        }));
                      }
                    }}
                  />
                </Zoom>
              </div>
            </div>
          ))}
        </div>

        {/* Left/right navigation arrows */}
        {galleryImages.length > 1 && (
          <>
            <Button
              variant="secondary"
              size="icon"
              className="absolute left-2 top-1/2 z-20 -translate-y-1/2 opacity-0 transition-opacity group-hover:opacity-100 shadow-md size-9"
              onClick={goPrev}
              aria-label="Previous image"
            >
              <ChevronLeft className="size-5" />
            </Button>
            <Button
              variant="secondary"
              size="icon"
              className="absolute right-2 top-1/2 z-20 -translate-y-1/2 opacity-0 transition-opacity group-hover:opacity-100 shadow-md size-9"
              onClick={goNext}
              aria-label="Next image"
            >
              <ChevronRight className="size-5" />
            </Button>

            {/* Dot indicators for mobile */}
            <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 gap-1.5 md:hidden">
              {galleryImages.map((_, index) => (
                <button
                  key={index}
                  onClick={() => setSelectedIndex(index)}
                  className={cn(
                    "size-2 rounded-full transition-all",
                    activeIndex === index
                      ? "bg-primary w-4"
                      : "bg-background/70",
                  )}
                  aria-label={`Go to image ${index + 1}`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {galleryImages.length > 1 && (
        <div className="overflow-x-auto">
          <div className="flex gap-2 p-1">
            {galleryImages.map((image, index) => (
              <button
                key={index}
                onClick={() => setSelectedIndex(index)}
                className={cn(
                  "relative size-16 shrink-0 rounded-md bg-muted transition-all sm:size-20",
                  activeIndex === index
                    ? "ring-2 ring-primary ring-offset-2 ring-offset-background"
                    : "opacity-60 hover:opacity-100 ring-1 ring-foreground/10",
                )}
                aria-label={`View image ${index + 1}`}
              >
                <img
                  src={image}
                  alt={`Product thumbnail ${index + 1}`}
                  className="h-full w-full rounded-md object-cover"
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

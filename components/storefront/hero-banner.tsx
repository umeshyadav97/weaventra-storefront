import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

export function HeroBanner() {
  return (
    <section className="relative w-full overflow-hidden bg-background">
      {/* Full-width hero image with overlay */}
      <div className="relative h-[min(78svh,720px)] min-h-[520px] max-h-[720px] overflow-hidden bg-foreground sm:h-[70vh] sm:min-h-[480px]">
        <img
          src="/weaventra-home-hero.png"
          alt="Warm minimalist living room with a handwoven rug"
          className="absolute inset-0 h-full w-full object-cover object-[62%_center] opacity-60 sm:object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-transparent" />

        <div className="relative mx-auto flex h-full w-full max-w-7xl items-center px-5 sm:px-6 lg:px-8">
          <div className="w-full min-w-0 max-w-xl">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-white/80 sm:text-sm sm:tracking-[0.2em]">
              THE ART OF FINE WEAVING
            </p>
            <h1 className="mt-4 max-w-[14ch] font-heading text-[clamp(2rem,8vw,3rem)] font-bold leading-[1.02] tracking-tight text-white sm:max-w-none sm:text-3xl md:text-4xl lg:text-6xl">
              Crafted With Tradition. Designed For Today.
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
              Experience the beauty of thoughtful craftsmanship, intricate
              textures and distinctive designs made to elevate your living
              spaces.
            </p>
            <div className="mt-7 flex w-full flex-col gap-3 sm:mt-8 sm:w-auto sm:flex-row sm:gap-4">
              <Button
                size="lg"
                className="w-full rounded-none bg-white px-4 text-sm text-black hover:bg-neutral-200 sm:w-auto sm:px-8 sm:text-base"
                render={<Link href="/products" />}
              >
                Explore Handmade Rugs
                <ArrowRight className="ml-2 size-4" />
              </Button>
              <Button
                size="lg"
                variant="ghost"
                className="w-full rounded-none border border-white px-4 text-sm text-white hover:bg-white hover:text-black sm:w-auto sm:px-8 sm:text-base"
                render={<Link href="/about#our-story" />}
              >
                Our Story
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Trust strip below hero */}
      {/* <div className="border-b border-border bg-background">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 overflow-x-auto px-4 py-3 text-xs text-muted-foreground sm:px-6 sm:text-sm lg:px-8">
          <span className="shrink-0">Free Shipping Over $100</span>
          <span className="hidden h-3 w-px bg-border sm:block" />
          <span className="shrink-0">Secure Payment</span>
          <span className="hidden h-3 w-px bg-border sm:block" />
          <span className="shrink-0">30-Day Returns</span>
          <span className="hidden h-3 w-px bg-border sm:block" />
          <span className="shrink-0">24/7 Support</span>
        </div>
      </div> */}
    </section>
  );
}

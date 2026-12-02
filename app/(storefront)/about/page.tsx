import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import promptImages from "@/data/weaventra-prompt-images.json"
import { EditorialImageGrid } from "@/components/storefront/editorial-image-grid"

export const metadata: Metadata = {
  title: "Our Story",
  description:
    "Discover the WEAVENTRA family rug-making story, rooted in Bhadohi since 1990 and shaped by generations of craft and design.",
}

const storyMoments = [
  {
    date: "1990 · The beginning",
    title: "One family’s first step into rugs",
    description:
      "Our story began when our father entered the carpet and rug industry. What started as a working life shaped by curiosity and dedication became the foundation of a family legacy.",
  },
  {
    date: "Years of learning",
    title: "Experience, earned one rug at a time",
    description:
      "Through years of hands-on work, he built a deep understanding of fibres, colour, pattern, weaving techniques and finishing. Every rug brought new knowledge and a greater respect for the people and patience behind the craft.",
  },
  {
    date: "A new generation",
    title: "Carrying the craft forward",
    description:
      "We carry that experience into WEAVENTRA with pride. We honour the care and skill that made this tradition meaningful while bringing our own perspective to the designs we create and the people we work with.",
  },
  {
    date: "WEAVENTRA today",
    title: "Rooted in tradition. Designed for today.",
    description:
      "Our rugs bring traditional craftsmanship together with contemporary palettes, patterns and ways of living. From considered collections to custom ideas, we work to make rugs that give a space warmth, character and a story of its own.",
  },
]

const values = ["Experience", "Trust", "Craftsmanship", "A passion for rugs"]

export default function AboutPage() {
  return (
    <div className="pb-14 sm:pb-20">
      <section
        id="our-story"
        className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[0.92fr_1.08fr] lg:gap-14 lg:px-8 lg:py-20"
      >
        <div className="order-2 lg:order-1">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            Our family history · Since 1990
          </p>
          <h1 className="max-w-xl font-heading text-4xl font-semibold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            A family legacy, woven one rug at a time.
          </h1>
          <p className="mt-6 text-lg font-medium text-foreground sm:text-xl">
            From our father’s first steps in the rug industry to the designs we create today.
          </p>
          <p className="mt-5 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base sm:leading-8">
            WEAVENTRA is built on more than three decades of family experience.
            We are proud of where our journey began, grateful for the knowledge
            gathered along the way, and excited to bring that heritage into
            contemporary homes.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/products"
              className="inline-flex items-center gap-2 rounded-md bg-foreground px-5 py-3 text-sm font-semibold text-background transition-opacity hover:opacity-85"
            >
              Explore our rugs <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/rug-process"
              className="inline-flex items-center gap-2 rounded-md border border-border px-5 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
            >
              Discover our process
            </Link>
          </div>
        </div>

        <div className="relative order-1 lg:order-2">
          <div className="aspect-[4/3] overflow-hidden rounded-md bg-muted sm:aspect-[5/4]">
            <img
              src="/weaventra-our-story-living-room.png"
              alt="A thoughtfully designed living room with a WEAVENTRA rug at its centre"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="absolute -bottom-4 left-4 rounded-md border border-border bg-background/95 px-4 py-3 shadow-sm sm:bottom-5 sm:left-5 sm:px-5">
            <p className="font-heading text-2xl font-semibold text-foreground">1990</p>
            <p className="text-xs text-muted-foreground">The first thread in our story</p>
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-muted/35">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="mb-9 max-w-2xl sm:mb-12">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              A journey shaped by craft
            </p>
            <h2 className="mt-3 font-heading text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Then, now, and the work still ahead.
            </h2>
            <p className="mt-4 text-sm leading-7 text-muted-foreground sm:text-base">
              Our history is not a finished chapter. It is knowledge passed on,
              refreshed through design, and carried forward with every new idea.
            </p>
          </div>

          <ol className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {storyMoments.map((moment, index) => (
              <li
                key={moment.date}
                className="relative flex flex-col rounded-md border border-border bg-background p-5 sm:p-6"
              >
                <span className="mb-6 flex size-9 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                  {moment.date}
                </p>
                <h3 className="mt-3 font-heading text-xl font-semibold leading-snug text-foreground">
                  {moment.title}
                </h3>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  {moment.description}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[0.7fr_1.3fr] lg:items-center lg:gap-14 lg:px-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            What we believe
          </p>
          <h2 className="mt-3 font-heading text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            A rug makes a room feel like yours.
          </h2>
        </div>
        <div>
          <p className="text-sm leading-7 text-muted-foreground sm:text-base sm:leading-8">
            A rug is more than home décor. It brings warmth, character and
            personality into a space. We want every WEAVENTRA design to reflect
            the care behind its making and to feel at home in the life lived
            around it. Our work stays grounded in the values our father began
            with: experience, trust, craftsmanship and a passion for rugs.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {values.map((value) => (
              <span
                key={value}
                className="rounded-sm border border-border bg-background px-3 py-2 text-xs font-medium text-foreground sm:text-sm"
              >
                {value}
              </span>
            ))}
          </div>
        </div>
      </section>

      <EditorialImageGrid
        title="The people and materials behind every rug"
        description="A glimpse of the materials, practical skill and thoughtful work that continue to shape our family’s craft."
        images={promptImages.filter(({ id }) => id >= 33 && id <= 36)}
      />

      <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 sm:pt-12 lg:px-8">
        <div className="rounded-md bg-foreground px-6 py-8 text-background sm:px-10 sm:py-10">
          <p className="max-w-3xl font-heading text-xl leading-relaxed sm:text-2xl">
            We honour the hands and knowledge that came before us, and keep
            creating with the world as it is today in mind.
          </p>
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.18em] text-background/70">
            WEAVENTRA — Rooted in Tradition. Designed for Today.
          </p>
        </div>
      </section>
    </div>
  )
}

"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, RotateCw } from "lucide-react";
import { Dot } from "@/components/ui";

export type FlipCard = {
  group: string;
  slug: string;
  name: string;
  front: string;
  back: string;
  frontAlt: string;
  backAlt: string;
};

const GROUPS = [
  { id: "grownup", label: "For grown-ups", dot: "grownup" as const },
  { id: "child", label: "For children", dot: "child" as const },
  { id: "instruction", label: "Instruction cards", dot: null },
];

/**
 * All the cards, both sides, built to be embedded in another site (Wix).
 *
 * Why a swipeable row and not a grid: an embed has a FIXED height on the host
 * page. A row keeps this page the same height at every screen width, where a
 * grid of 35 cards would grow and shrink.
 *
 * Turning a card over:
 *   - mouse: hover turns it, leaving turns it back; a click also toggles
 *   - touch: tap toggles (hover events from a finger are ignored)
 *   - keyboard: Tab to a card's button, Enter or Space toggles
 * Both pictures stay in the accessibility tree, so a screen reader reads the
 * front's description and the back's full text whichever way up it is.
 */
export function FlipDeck({ cards }: { cards: FlipCard[] }) {
  const [group, setGroup] = useState(GROUPS[0].id);
  const [flipped, setFlipped] = useState<Set<string>>(new Set());
  const rowRef = useRef<HTMLUListElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const shown = cards.filter((c) => c.group === group);
  const key = (c: FlipCard) => `${c.group}/${c.slug}`;

  const set = (k: string, on: boolean) =>
    setFlipped((prev) => {
      const next = new Set(prev);
      if (on) next.add(k);
      else next.delete(k);
      return next;
    });

  const scrollByCards = (dir: 1 | -1) => {
    const row = rowRef.current;
    if (!row) return;
    const card = row.querySelector("li");
    const step = card ? card.getBoundingClientRect().width + 24 : 320;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollBy({ left: dir * step * 2, behavior: smooth ? "smooth" : "auto" });
  };

  const selectGroup = (id: string) => {
    setGroup(id);
    setFlipped(new Set());
    rowRef.current?.scrollTo({ left: 0 });
  };

  // Left/right arrow keys move between tabs (the standard tab pattern).
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const n = (i + (e.key === "ArrowRight" ? 1 : -1) + GROUPS.length) % GROUPS.length;
    selectGroup(GROUPS[n].id);
    tabRefs.current[n]?.focus();
  };

  return (
    <div className="px-4 py-6 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Card sets"
          className="-mx-1 flex min-w-0 flex-1 gap-2 overflow-x-auto px-1 pb-2 [scrollbar-width:none] sm:flex-none sm:pb-0"
        >
          {GROUPS.map((g, i) => {
            const count = cards.filter((c) => c.group === g.id).length;
            const active = g.id === group;
            return (
              <button
                key={g.id}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                role="tab"
                id={`tab-${g.id}`}
                aria-selected={active}
                aria-controls="flip-panel"
                tabIndex={active ? 0 : -1}
                onClick={() => selectGroup(g.id)}
                onKeyDown={(e) => onTabKey(e, i)}
                className={clsx(
                  "inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border-2 border-navy px-3.5 py-1.5 text-[15px] font-bold transition-all sm:px-4 sm:py-2 sm:text-base",
                  active ? "bg-navy text-white" : "bg-surface text-navy shadow-pop-sm hover:-translate-y-0.5",
                )}
              >
                {g.dot ? <Dot kind={g.dot} className="h-3.5 w-3.5" /> : null}
                {g.label}
                <span className={clsx("rounded-full px-2 text-sm", active ? "bg-white/20" : "bg-sun-soft")}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="hidden shrink-0 items-center gap-2 [@media(hover:hover)]:flex">
          <button
            type="button"
            onClick={() => scrollByCards(-1)}
            aria-label="Previous cards"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-navy bg-surface text-navy shadow-pop-sm transition-all hover:-translate-y-0.5 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
          >
            <ChevronLeft aria-hidden="true" className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => scrollByCards(1)}
            aria-label="Next cards"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-navy bg-sun text-navy shadow-pop-sm transition-all hover:-translate-y-0.5 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
          >
            <ChevronRight aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
      </div>

      <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-muted">
        <RotateCw aria-hidden="true" className="h-4 w-4 shrink-0" />
        <span className="hidden [@media(hover:hover)]:inline">
          Hover over a card to turn it over, or use the arrows to see more.
        </span>
        <span className="[@media(hover:hover)]:hidden">Tap a card to turn it over. Swipe for more.</span>
      </p>

      <ul
        id="flip-panel"
        role="tabpanel"
        aria-labelledby={`tab-${group}`}
        ref={rowRef}
        className="mt-4 flex snap-x snap-mandatory gap-6 overflow-x-auto pb-5 pt-1 [scrollbar-width:thin]"
      >
        {shown.map((c) => {
          const k = key(c);
          const on = flipped.has(k);
          return (
            <li key={k} className="w-[300px] shrink-0 snap-start sm:w-[340px]">
              <div
                className="flip-scene relative aspect-[680/1000] w-full"
                onPointerEnter={(e) => e.pointerType === "mouse" && set(k, true)}
                onPointerLeave={(e) => e.pointerType === "mouse" && set(k, false)}
              >
                <div className={clsx("flip-inner", on && "is-flipped")}>
                  <img
                    src={c.front}
                    alt={c.frontAlt}
                    width={680}
                    height={1000}
                    loading="lazy"
                    draggable={false}
                    className="flip-face h-full w-full"
                  />
                  <img
                    src={c.back}
                    alt={c.backAlt}
                    width={680}
                    height={1000}
                    loading="lazy"
                    draggable={false}
                    className="flip-face flip-back h-full w-full"
                  />
                </div>
                {/* Covers the card so a tap, click or Enter/Space turns it over. */}
                <button
                  type="button"
                  onClick={() => set(k, !on)}
                  aria-pressed={on}
                  aria-label={`Turn over the ${c.name} card`}
                  className="absolute inset-0 z-10 cursor-pointer rounded-[18px] focus-visible:outline-offset-4"
                />
              </div>
              <p className="mt-3 text-center font-display text-lg font-semibold text-navy">{c.name}</p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

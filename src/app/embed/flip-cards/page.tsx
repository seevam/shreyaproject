import type { Metadata } from "next";
import data from "@content/flip-cards.json";
import { FlipDeck, type FlipCard } from "@/components/FlipDeck";

/**
 * The flip cards on their own, with no site header or footer (see
 * HideOnEmbed), for embedding in the Wix site with an "Embed a Site" element.
 *
 * Kept out of search results: the same cards belong to the host page.
 */
export const metadata: Metadata = {
  title: "The cards, both sides",
  robots: { index: false, follow: false },
};

export default function FlipCardsEmbed() {
  const cards: FlipCard[] = data.cards.filter((c) => !c.hidden);
  return <FlipDeck cards={cards} />;
}

// Card-a-Rowt deck logic — pure functions, shared by UI and tests.
// Card shape matches APIv2 GET /cards so live and built-in decks swap.
export const SUITS = [
  { name: "spades", label: "Spades", symbol: "\u2660", color: "black" },
  { name: "hearts", label: "Hearts", symbol: "\u2665", color: "red" },
  { name: "diamonds", label: "Diamonds", symbol: "\u2666", color: "red" },
  { name: "clubs", label: "Clubs", symbol: "\u2663", color: "black" },
];
export const RANKS = [
  ["ace", "Ace", "A", 1], ["2", "2", "2", 2], ["3", "3", "3", 3],
  ["4", "4", "4", 4], ["5", "5", "5", 5], ["6", "6", "6", 6],
  ["7", "7", "7", 7], ["8", "8", "8", 8], ["9", "9", "9", 9],
  ["10", "10", "10", 10], ["jack", "Jack", "J", 11],
  ["queen", "Queen", "Q", 12], ["king", "King", "K", 13],
];
export function buildDeck() {
  const cards = [];
  for (const suit of SUITS) {
    for (const [rank, rankLabel, short, value] of RANKS) {
      cards.push({
        id: rank + "-of-" + suit.name,
        name: rankLabel + " of " + suit.label,
        rank, rankLabel, short, value,
        suit: suit.name, suitLabel: suit.label,
        symbol: suit.symbol, color: suit.color,
        label: short + suit.symbol,
      });
    }
  }
  return cards;
}
export function shuffleDeck(cards, random) {
  const rand = typeof random === "function" ? random : Math.random;
  const deck = cards.slice();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
export function filterCards(cards, filter) {
  const f = filter || {};
  const suit = String(f.suit || "").toLowerCase();
  const q = String(f.q || "").trim().toLowerCase();
  return cards.filter((card) =>
    (!suit || card.suit === suit) &&
    (!q || card.name.toLowerCase().includes(q) || card.id.includes(q)));
}
export default buildDeck;

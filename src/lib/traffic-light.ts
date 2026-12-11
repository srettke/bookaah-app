export type Colour = "green" | "orange" | "red" | "grey";
type Signal = "green" | "orange" | "red";

export interface NetworkStats {
  bookings: number;
  providers: number;
  attended: number;
  noShows: number;
  redProviders: number;
  orangeRatings: number;
  ratings: number;
}

const RANK: Record<Signal, number> = { green: 0, orange: 1, red: 2 };

/** Shared network colour: the worse of attendance and provider ratings. */
export function networkColour(s: NetworkStats): Colour {
  if (s.bookings < 3 || s.providers < 2) return "grey";

  let attendance: Signal = "green";
  const marked = s.attended + s.noShows;
  if (marked > 0) {
    const share = s.attended / marked;
    attendance = share >= 0.8 ? "green" : share >= 0.5 ? "orange" : "red";
  }

  let rating: Signal = "green";
  if (s.redProviders >= 2) rating = "red";
  else if (s.ratings > 0 && s.orangeRatings * 2 > s.ratings) rating = "orange";

  return RANK[attendance] >= RANK[rating] ? attendance : rating;
}

/** A rating can be changed for 24 hours after it was first given. */
export function canChangeRating(ratedAt: string | null, now: Date = new Date()): boolean {
  if (!ratedAt) return true;
  return now.getTime() - new Date(ratedAt).getTime() <= 24 * 60 * 60 * 1000;
}

/** Regulars have booked with you 3 or more times. */
export function isRegular(seenCount: number): boolean {
  return seenCount >= 3;
}

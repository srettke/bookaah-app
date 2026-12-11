/** 1 credit = one outgoing text of up to 160 characters; an emoji drops that to 70. */
const EMOJI = /\p{Extended_Pictographic}/u;

export function hasEmoji(text: string): boolean {
  return EMOJI.test(text);
}

export function charsPerCredit(text: string): number {
  return hasEmoji(text) ? 70 : 160;
}

export function creditsFor(text: string): number {
  if (text.length === 0) return 0;
  return Math.ceil(text.length / charsPerCredit(text));
}

/** Warnings at 100 credits left, 2 days left and 1 day left. */
export function creditWarning(credits: number, daysLeft: number): string | null {
  if (credits <= 0) return "You’re out of credits.";
  if (daysLeft <= 0) return "Your week has ended.";
  if (credits <= 100) return `${credits} credits left.`;
  if (daysLeft <= 2) return `${daysLeft} ${daysLeft === 1 ? "day" : "days"} left this week.`;
  return null;
}

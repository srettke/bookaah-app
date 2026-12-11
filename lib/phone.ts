/** Australian mobiles only. Stored as +614XXXXXXXX. */
export function normaliseAuMobile(input: string): string | null {
  const digits = input.replace(/[^\d+]/g, "");
  let rest: string | null = null;
  if (/^04\d{8}$/.test(digits)) rest = digits.slice(1);
  else if (/^\+?614\d{8}$/.test(digits)) rest = digits.replace(/^\+?61/, "");
  else if (/^4\d{8}$/.test(digits)) rest = digits;
  return rest ? `+61${rest}` : null;
}

export function formatPhone(e164: string): string {
  const m = /^\+61(4\d{2})(\d{3})(\d{3})$/.exec(e164);
  return m ? `0${m[1]} ${m[2]} ${m[3]}` : e164;
}

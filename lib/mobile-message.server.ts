/**
 * Mobile Message's API, called directly with the account's own API login
 * (in Mobile Message: Settings, then API). Server code only: the login is a secret.
 */
export const MOBILE_MESSAGE_API = "https://api.mobilemessage.com.au";

/** The Authorization header for Mobile Message, or null when the API login isn't set. */
export function mobileMessageAuth(): string | null {
  const username = process.env["MOBILE_MESSAGE_API_USERNAME"];
  const password = process.env["MOBILE_MESSAGE_API_PASSWORD"];
  if (!username || !password) return null;
  return `Basic ${btoa(`${username}:${password}`)}`;
}

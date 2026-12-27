export const deployedWebsite = "https://saloon-booking-system-flax.vercel.app";

// Never use an arbitrary request origin as an email destination.
export function teamInviteUrl(origin?: string, configured = process.env.CLIENT_URL, production = process.env.NODE_ENV === "production") {
  let website = deployedWebsite;
  if (configured && origin !== deployedWebsite) {
    const url = new URL(configured);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (local ? !production && ["http:", "https:"].includes(url.protocol) : url.protocol === "https:") {
      website = url.origin;
    }
  }
  return website + "/auth/set-password";
}

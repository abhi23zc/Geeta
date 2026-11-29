/**
 * User-friendly error message resolution for music playback and catalog services.
 * Transforms raw developer exceptions, low-level engine codes, and network errors
 * into clear, actionable, and comforting messages. Never exposes raw technical
 * details or stack traces to the user.
 */

export function formatUserFriendlyPlayerError(
  rawError: string | null | undefined,
  language: string = "en",
): string {
  if (!rawError) return "";
  const err = String(rawError).trim().toLowerCase();

  // 1. Streaming, network, source, DNS, or offline connectivity errors
  if (
    err.includes("source error") ||
    err.includes("http") ||
    err.includes("network") ||
    err.includes("connection") ||
    err.includes("connect") ||
    err.includes("timeout") ||
    err.includes("unreachable") ||
    err.includes("io_unspecified") ||
    err.includes("offline") ||
    err.includes("dns") ||
    err.includes("failed to fetch") ||
    err.includes("network request failed") ||
    err.includes("disconnected")
  ) {
    return language === "hi"
      ? "ऑडियो स्ट्रीम नहीं हो सका। कृपया अपना इंटरनेट कनेक्शन जांचें।"
      : "Unable to stream audio. Please check your internet connection.";
  }

  // 2. Playback buffering or loading taking too long
  if (
    err.includes("too long") ||
    err.includes("taking too long") ||
    err.includes("stalled") ||
    err.includes("timed out")
  ) {
    return language === "hi"
      ? "ऑडियो लोड होने में समय लग रहा है। कृपया पुनः प्रयास करें।"
      : "Loading is taking longer than expected. Tap Retry to continue.";
  }

  // 3. Track availability, missing asset, or coming soon
  if (
    err.includes("coming soon") ||
    err.includes("unavailable") ||
    err.includes("not found") ||
    err.includes("404") ||
    err.includes("no verified") ||
    err.includes("missing")
  ) {
    return language === "hi"
      ? "यह रिकॉर्डिंग वर्तमान में उपलब्ध नहीं है। कृपया दूसरा भजन या श्लोक चुनें।"
      : "This sacred recording is currently unavailable. Please choose another track.";
  }

  // 4. File integrity or verification failure
  if (
    err.includes("verification") ||
    err.includes("corrupt") ||
    err.includes("checksum") ||
    err.includes("hash")
  ) {
    return language === "hi"
      ? "ऑडियो फ़ाइल सत्यापित नहीं हो सकी। कृपया पुनः प्रयास करें।"
      : "Audio file could not be verified. Tap Retry to refresh.";
  }

  // 5. Friendly generic fallback for any other unexpected error
  return language === "hi"
    ? "ऑडियो शुरू नहीं हो सका। कृपया कनेक्शन जांचें और पुनः प्रयास करें।"
    : "Playback couldn't start. Please check your connection and tap Retry.";
}

export function formatUserFriendlyCatalogError(
  rawError: string | null | undefined,
  language: string = "en",
): string {
  if (!rawError) return "";
  const err = String(rawError).trim().toLowerCase();

  if (
    err.includes("offline") ||
    err.includes("network") ||
    err.includes("failed to fetch") ||
    err.includes("network request failed") ||
    err.includes("timeout")
  ) {
    return language === "hi"
      ? "संगीत संग्रह लोड नहीं हो सका। कृपया अपना इंटरनेट कनेक्शन जांचें।"
      : "Unable to load music catalog. Please check your internet connection.";
  }

  return language === "hi"
    ? "संगीत संग्रह वर्तमान में अनुपलब्ध है। कृपया कुछ समय बाद पुनः प्रयास करें।"
    : "Sacred music catalog is temporarily unavailable. Please try again later.";
}

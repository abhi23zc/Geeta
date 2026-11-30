function copy(language: string, en: string, hi: string, hinglish: string) {
  return language === "hi" ? hi : language === "hinglish" ? hinglish : en;
}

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
    return copy(language,
      "Could not play the audio. Check your internet.",
      "ऑडियो नहीं चला। इंटरनेट देखें।",
      "Audio nahi chala. Internet check karein.",
    );
  }

  // 2. Playback buffering or loading taking too long
  if (
    err.includes("too long") ||
    err.includes("taking too long") ||
    err.includes("stalled") ||
    err.includes("timed out")
  ) {
    return copy(language,
      "The audio is taking a while to load. Try again.",
      "ऑडियो खुलने में समय लग रहा है। फिर कोशिश करें।",
      "Audio khulne mein samay lag raha hai. Phir koshish karein.",
    );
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
    return copy(language,
      "This recording isn’t ready to play. Choose another one.",
      "यह रिकॉर्डिंग अभी नहीं चल सकती। कोई दूसरी चुनें।",
      "Yeh recording abhi nahi chal sakti. Koi doosri chunein.",
    );
  }

  // 4. File integrity or verification failure
  if (
    err.includes("verification") ||
    err.includes("corrupt") ||
    err.includes("checksum") ||
    err.includes("hash")
  ) {
    return copy(language,
      "Could not open this audio file. Try again.",
      "यह ऑडियो फ़ाइल नहीं खुली। फिर कोशिश करें।",
      "Yeh audio file nahi khuli. Phir koshish karein.",
    );
  }

  // 5. Friendly generic fallback for any other unexpected error
  return copy(language,
      "Could not start the audio. Check your internet and try again.",
      "ऑडियो शुरू नहीं हुआ। इंटरनेट देखें और फिर कोशिश करें।",
      "Audio shuru nahi hua. Internet check karein aur phir koshish karein.",
    );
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
    return copy(language,
      "Could not open the music list. Check your internet.",
      "संगीत की सूची नहीं खुली। इंटरनेट देखें।",
      "Music ki list nahi khuli. Internet check karein.",
    );
  }

  return copy(language,
      "The music list is unavailable. Try again in a little while.",
      "संगीत की सूची अभी नहीं खुल रही। थोड़ी देर बाद फिर कोशिश करें।",
      "Music ki list abhi nahi khul rahi. Thodi der baad phir koshish karein.",
    );
}

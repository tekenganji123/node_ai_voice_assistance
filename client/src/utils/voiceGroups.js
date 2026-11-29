export const VOICE_GROUP_ORDER = [
  "American English — Female",
  "American English — Male",
  "British English — Female",
  "British English — Male",
];

export function accentBadge(accent) {
  if (!accent) return "";
  if (accent.includes("British")) return "UK";
  if (accent.includes("American")) return "US";
  return accent.slice(0, 2).toUpperCase();
}

export function genderShort(gender) {
  if (!gender) return "";
  return gender.startsWith("F") ? "F" : gender.startsWith("M") ? "M" : gender;
}

export function gradeTone(grade) {
  if (!grade) return "neutral";
  const lead = grade.charAt(0).toUpperCase();
  if (lead === "A") return "high";
  if (lead === "B") return "good";
  if (lead === "C") return "mid";
  return "low";
}

export function groupVoices(voices) {
  const buckets = new Map(VOICE_GROUP_ORDER.map((g) => [g, []]));
  for (const v of voices ?? []) {
    const key = `${v.accent} — ${v.gender}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(v);
  }
  return VOICE_GROUP_ORDER.filter((g) => buckets.get(g)?.length).map((g) => ({
    label: g,
    short:
      g.includes("British") ? (g.includes("Female") ? "UK · Female" : "UK · Male") : g.includes("Female") ? "US · Female" : "US · Male",
    voices: buckets.get(g),
  }));
}

export function filterVoices(voices, query) {
  const q = query.trim().toLowerCase();
  if (!q) return voices ?? [];
  return (voices ?? []).filter((v) => {
    const haystack = [v.id, v.label, v.accent, v.gender, v.grade]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

/** Flat list in display order (for keyboard nav). */
export function flatGroupedVoices(groups) {
  return groups.flatMap((g) => g.voices);
}
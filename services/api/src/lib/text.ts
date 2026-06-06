export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function decodeBase64ToText(base64: string): string {
  return Buffer.from(base64, "base64").toString("utf8");
}

export function parseNumericToken(value: string | undefined): number | undefined {
  if (!value) {
    return undefined;
  }

  const normalized = value.replace(",", ".").replace(/[^\d.-]/g, "");
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function parseSleepDurationToMinutes(input: string): number | undefined {
  const compact = input.toLowerCase();
  const hourMatch = compact.match(/(\d+)\s*h/);
  const minuteMatch = compact.match(/(\d+)\s*m/);

  if (hourMatch || minuteMatch) {
    return (Number(hourMatch?.[1] ?? 0) * 60) + Number(minuteMatch?.[1] ?? 0);
  }

  const numeric = parseNumericToken(input);
  return numeric ? Math.round(numeric) : undefined;
}


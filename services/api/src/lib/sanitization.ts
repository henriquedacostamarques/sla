const suspiciousPatterns = [
  /ignore\s+previous\s+instructions/gi,
  /drop\s+table/gi,
  /truncate\s+table/gi,
  /delete\s+from/gi,
  /union\s+select/gi,
  /<script/gi,
  /javascript:/gi,
  /system\s*:/gi,
  /assistant\s*:/gi,
];

export function sanitizeFreeText(input: string): string {
  const normalized = input
    .normalize("NFKC")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return suspiciousPatterns.reduce(
    (current, pattern) => current.replace(pattern, "[redacted]"),
    normalized,
  );
}

export function containsSuspiciousContent(input: string): boolean {
  return suspiciousPatterns.some((pattern) => pattern.test(input));
}

export function isSupportedUploadType(contentType: string): boolean {
  return [
    "application/pdf",
    "text/plain",
    "image/png",
    "image/jpeg",
    "image/webp",
  ].includes(contentType.toLowerCase());
}


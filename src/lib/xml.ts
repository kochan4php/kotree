// One XML escaper for feeds, sitemaps and badges. The five entities below are
// the whole set that can change XML or attribute boundaries.
const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

export const escapeXml = (value: string): string => value.replace(/[&<>"']/g, (char) => ESCAPES[char]);

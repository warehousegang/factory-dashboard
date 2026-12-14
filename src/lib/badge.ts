const LEFT_COLOR = "#0a1330";
const PAD = 10;
const CHAR_W = 6.6; // approx. Verdana 11px average, wide enough to avoid clipping

export function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function textWidth(s: string): number {
  return Math.ceil(Array.from(s).length * CHAR_W);
}

export function renderBadge(left: string, right: string, color: string): string {
  const lw = textWidth(left) + PAD * 2;
  const rw = textWidth(right) + PAD * 2;
  const w = lw + rw;
  const l = escapeXml(left);
  const r = escapeXml(right);
  const c = escapeXml(color);
  const label = `${l}: ${r}`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" role="img" aria-label="${label}">` +
    `<title>${label}</title>` +
    `<clipPath id="r"><rect width="${w}" height="20" rx="3" fill="#fff"/></clipPath>` +
    `<g clip-path="url(#r)"><rect width="${lw}" height="20" fill="${LEFT_COLOR}"/>` +
    `<rect x="${lw}" width="${rw}" height="20" fill="${c}"/></g>` +
    `<g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">` +
    `<text x="${lw / 2}" y="14">${l}</text><text x="${lw + rw / 2}" y="14">${r}</text></g></svg>`
  );
}

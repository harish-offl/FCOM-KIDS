const PALETTES: Record<string, { bg: string; ink: string; accent: string; accent2: string; soft: string }> = {
  cream: { bg: "#F7EEDD", ink: "#291D1D", accent: "#8E2676", accent2: "#F3B01C", soft: "#EADBC4" },
  plum: { bg: "#8E2676", ink: "#F7EEDD", accent: "#F3B01C", accent2: "#EE342F", soft: "#A63D8D" },
  sunshine: { bg: "#F3B01C", ink: "#291D1D", accent: "#8E2676", accent2: "#EE342F", soft: "#F7C44D" },
  crimson: { bg: "#EE342F", ink: "#F7EEDD", accent: "#F3B01C", accent2: "#8E2676", soft: "#F45B56" },
  espresso: { bg: "#291D1D", ink: "#F7EEDD", accent: "#F3B01C", accent2: "#EE342F", soft: "#3D2D2D" },
};

function esc(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function hashSeed(seed: string) {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function wrapTitle(text: string, maxChars: number, maxLines = 3) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if ((line + " " + word).trim().length > maxChars && line) {
      lines.push(line.trim());
      line = word;
    } else {
      line = (line + " " + word).trim();
    }
    if (lines.length >= maxLines) break;
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines.slice(0, maxLines);
}

function garment(kind: string, ink: string, accent: string, accent2: string, soft: string) {
  switch (kind) {
    case "tshirt":
    case "tee":
      return `
        <g transform="translate(400 560)">
          <path d="M-205 -190 L-110 -245 Q-45 -195 0 -195 Q45 -195 110 -245 L205 -190 L300 -80 L210 -15 L150 -70 L150 240 Q0 275 -150 240 L-150 -70 L-210 -15 L-300 -80 Z" fill="${ink}" />
          <path d="M-108 -243 Q-48 -178 0 -178 Q48 -178 108 -243" fill="none" stroke="${soft}" stroke-width="14" stroke-linecap="round" />
          <circle cx="0" cy="40" r="74" fill="${accent}" />
          <path d="M-36 48 Q0 -8 36 48 Q0 82 -36 48 Z" fill="${accent2}" />
        </g>`;
    case "shirt":
      return `
        <g transform="translate(400 555)">
          <path d="M-190 -195 L-90 -240 L0 -190 L90 -240 L190 -195 L282 -85 L196 -24 L144 -76 L144 250 L-144 250 L-144 -76 L-196 -24 L-282 -85 Z" fill="${ink}" />
          <path d="M-90 -240 L0 -145 L90 -240 L58 -256 L0 -198 L-58 -256 Z" fill="${soft}" />
          <line x1="0" y1="-145" x2="0" y2="250" stroke="${soft}" stroke-width="8" stroke-opacity="0.65" />
          <g fill="${accent}">
            <rect x="-118" y="-80" width="88" height="72" rx="10" />
            <rect x="30" y="-80" width="88" height="72" rx="10" />
            <rect x="-118" y="20" width="88" height="72" rx="10" />
            <rect x="30" y="20" width="88" height="72" rx="10" />
          </g>
          <circle cx="6" cy="-60" r="7" fill="${accent2}" />
          <circle cx="6" cy="20" r="7" fill="${accent2}" />
          <circle cx="6" cy="100" r="7" fill="${accent2}" />
          <path d="M-120 178 L120 178" stroke="${accent2}" stroke-width="10" stroke-linecap="round" stroke-dasharray="10 14" />
        </g>`;
    case "denim":
      return `
        <g transform="translate(400 545)">
          <path d="M-180 -230 L180 -230 L205 15 L120 28 L96 -120 L106 255 L18 255 L0 30 L-18 255 L-106 255 L-96 -120 L-120 28 L-205 15 Z" fill="${ink}" />
          <path d="M-180 -230 L180 -230 L172 -170 L-172 -170 Z" fill="${soft}" />
          <path d="M-172 -172 L172 -172" stroke="${accent}" stroke-width="12" stroke-dasharray="22 12" />
          <g fill="${accent2}">
            <circle cx="150" cy="-196" r="9" />
            <circle cx="-150" cy="-196" r="9" />
            <circle cx="150" cy="-158" r="9" />
          </g>
          <path d="M30 -130 Q86 -70 76 10" fill="none" stroke="${soft}" stroke-width="7" stroke-opacity="0.6" />
          <path d="M-30 -130 Q-86 -70 -76 10" fill="none" stroke="${soft}" stroke-width="7" stroke-opacity="0.6" />
          <path d="M-90 218 L90 218" stroke="${accent}" stroke-width="10" stroke-linecap="round" stroke-dasharray="8 12" />
        </g>`;
    case "shorts":
      return `
        <g transform="translate(400 650)">
          <path d="M-210 -200 L210 -200 L260 190 L48 210 L0 30 L-48 210 L-260 190 Z" fill="${ink}" />
          <path d="M-210 -200 L210 -200 L218 -132 L-218 -132 Z" fill="${soft}" />
          <path d="M-204 -140 L204 -140" stroke="${accent}" stroke-width="14" stroke-linecap="round" />
          <path d="M-110 -40 L-72 -40 L-72 90 L-110 90 Z" fill="${accent}" />
          <path d="M110 -40 L72 -40 L72 90 L110 90 Z" fill="${accent}" />
          <path d="M0 -100 L0 0" stroke="${soft}" stroke-width="8" />
          <circle cx="0" cy="-100" r="9" fill="${accent2}" />
        </g>`;
    case "sweatshirt":
      return `
        <g transform="translate(400 560)">
          <path d="M-200 -180 L-92 -235 Q0 -180 92 -235 L200 -180 L292 -60 L292 70 L190 70 L190 -35 L190 250 L-190 250 L-190 -35 L-190 70 L-292 70 L-292 -60 Z" fill="${ink}" />
          <path d="M-110 -215 Q-50 -150 0 -150 Q50 -150 110 -215" fill="none" stroke="${soft}" stroke-width="20" stroke-linecap="round" />
          <path d="M-170 188 L170 188 L170 250 L-170 250 Z" fill="${soft}" />
          <path d="M-170 188 L170 188" stroke="${accent}" stroke-width="10" stroke-dasharray="16 10" />
          <path d="M-80 -80 L80 -80 L70 30 L-70 30 Z" fill="${accent}" />
          <path d="M-40 -45 L40 -55 M-36 -5 L42 5" stroke="${accent2}" stroke-width="12" stroke-linecap="round" />
          <circle cx="0" cy="105" r="14" fill="${accent2}" />
        </g>`;
    case "shoes":
      return `
        <g transform="translate(400 610)">
          <path d="M-270 40 Q-260 -40 -150 -55 L-90 -120 Q-20 -165 40 -120 L120 -70 Q210 -65 260 -10 Q285 30 255 80 L-250 80 Q-290 80 -270 40 Z" fill="${ink}" />
          <path d="M-250 80 L255 80 Q275 80 270 112 L-248 112 Q-288 112 -278 88 Z" fill="${soft}" />
          <path d="M-70 -98 Q-20 -40 28 -28 Q86 -8 118 44" fill="none" stroke="${accent}" stroke-width="22" stroke-linecap="round" />
          <path d="M-26 -112 L20 -64 M24 -124 L72 -78" stroke="${accent2}" stroke-width="14" stroke-linecap="round" />
          <circle cx="186" cy="24" r="20" fill="${accent2}" />
          <path d="M-140 32 Q-60 66 20 42 Q80 24 130 44" fill="none" stroke="${soft}" stroke-width="9" stroke-dasharray="10 12" />
        </g>`;
    case "set":
      return `
        <g transform="translate(400 540)">
          <g transform="translate(-108 0) scale(0.72)">
            <path d="M-150 -170 L-70 -212 L0 -172 L70 -212 L150 -170 L228 -76 L160 -20 L112 -68 L112 168 L-112 168 L-112 -68 L-160 -20 L-228 -76 Z" fill="${ink}" />
            <path d="M-70 -212 L0 -128 L70 -212 L44 -226 L0 -176 L-44 -226 Z" fill="${soft}" />
            <path d="M0 -128 L0 168" stroke="${soft}" stroke-width="8" />
            <circle cx="6" cy="-40" r="7" fill="${accent}" />
            <circle cx="6" cy="20" r="7" fill="${accent}" />
            <circle cx="6" cy="80" r="7" fill="${accent}" />
          </g>
          <g transform="translate(128 110) scale(0.7)">
            <path d="M-190 -180 L190 -180 L236 170 L44 190 L0 28 L-44 190 L-236 170 Z" fill="${ink}" />
            <path d="M-190 -180 L190 -180 L196 -118 L-196 -118 Z" fill="${soft}" />
            <path d="M-184 -126 L184 -126" stroke="${accent}" stroke-width="14" stroke-linecap="round" />
            <path d="M-86 -30 L-50 -30 L-50 100 L-86 100 Z" fill="${accent}" />
            <path d="M86 -30 L50 -30 L50 100 L86 100 Z" fill="${accent}" />
          </g>
          <circle cx="-245" cy="-230" r="34" fill="${accent2}" />
          <path d="M-265 -230 Q-245 -210 -225 -230" fill="none" stroke="${ink}" stroke-width="7" stroke-linecap="round" />
        </g>`;
    case "hero":
      return `
        <g transform="translate(400 520)">
          <circle cx="0" cy="-20" r="238" fill="${soft}" />
          <path d="M-150 -130 Q-40 -190 48 -150 Q108 -120 76 -30 Q40 80 -80 140 Q-198 176 -236 70 Q-268 -50 -150 -130 Z" fill="${ink}" opacity="0.96" />
          <path d="M96 -120 Q210 -90 238 30 Q262 156 150 214 Q56 258 10 176 Q-28 100 40 24 Q76 -18 96 -120 Z" fill="${accent}" />
          <circle cx="-30" cy="-88" r="38" fill="${accent2}" />
          <path d="M-176 176 Q-24 122 190 190" fill="none" stroke="${ink}" stroke-width="20" stroke-linecap="round" />
          <path d="M-230 -170 L-186 -186 M-214 -216 L-186 -186 M-158 -214 L-186 -186" stroke="${accent2}" stroke-width="14" stroke-linecap="round" />
          <circle cx="210" cy="-150" r="26" fill="${ink}" />
          <circle cx="-206" cy="40" r="18" fill="${accent2}" />
        </g>`;
    case "category":
      return `
        <g transform="translate(400 540)">
          <circle cx="0" cy="0" r="250" fill="${soft}" />
          <path d="M-130 -170 L-52 -212 L0 -180 L52 -212 L130 -170 L200 -70 L140 -20 L100 -62 L100 172 L-100 172 L-100 -62 L-140 -20 L-200 -70 Z" fill="${ink}" />
          <path d="M-52 -212 L0 -150 L52 -212 L34 -224 L0 -188 L-34 -224 Z" fill="${accent}" />
          <path d="M0 -150 L0 172" stroke="${soft}" stroke-width="8" />
          <circle cx="220" cy="-170" r="44" fill="${accent2}" />
          <path d="M-248 130 L-206 130 M-227 110 L-227 150" stroke="${accent}" stroke-width="12" stroke-linecap="round" />
        </g>`;
    default:
      return garment("shirt", ink, accent, accent2, soft);
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const title = (searchParams.get("title") ?? "FCOM Kids").slice(0, 60);
  const subtitle = (searchParams.get("subtitle") ?? "Fashion Comfort").slice(0, 48);
  const kindRaw = (searchParams.get("kind") ?? "shirt").toLowerCase();
  const kind = ["shirt", "tshirt", "denim", "shorts", "sweatshirt", "shoes", "set", "hero", "category"].includes(kindRaw)
    ? kindRaw
    : kindRaw.includes("shoe")
      ? "shoes"
      : "shirt";
  const bgKey = (searchParams.get("bg") ?? "cream").toLowerCase();
  const palette = PALETTES[bgKey] ?? PALETTES.cream;
  const seed = searchParams.get("seed") ?? title;
  const hash = hashSeed(seed);

  const width = 800;
  const height = 1000;
  const lines = wrapTitle(title, kind === "hero" ? 16 : 15, 3);
  const titleSize = lines.length >= 3 ? 76 : lines.length === 2 ? 86 : 96;
  const baseY = 108 + titleSize;

  const blobs = Array.from({ length: 5 }).map((_, i) => {
    const cx = 100 + ((hash >> (i * 3)) % 600);
    const cy = 120 + ((hash >> (i * 5 + 2)) % 760);
    const r = 60 + ((hash >> (i * 4)) % 120);
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${i % 2 === 0 ? palette.soft : palette.accent}" opacity="${0.18 + (i % 3) * 0.06}" />`;
  });

  const titleLines = lines
    .map(
      (line, i) =>
        `<text x="64" y="${baseY + i * (titleSize * 0.88)}" font-family="'Bricolage Grotesque', 'Arial Black', Impact, sans-serif" font-weight="800" font-size="${titleSize}" letter-spacing="-3" fill="${palette.ink}">${esc(line)}</text>`,
    )
    .join("");

  const isHero = kind === "hero";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${palette.bg}" />
      <stop offset="1" stop-color="${palette.soft}" stop-opacity="0.92" />
    </linearGradient>
    <pattern id="dots" width="26" height="26" patternUnits="userSpaceOnUse">
      <circle cx="3" cy="3" r="1.6" fill="${palette.ink}" opacity="0.14" />
    </pattern>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#bg)" />
  <rect width="${width}" height="${height}" fill="url(#dots)" />
  ${blobs.join("")}
  <g opacity="0.95">
    <rect x="40" y="40" width="${width - 80}" height="${height - 80}" rx="42" fill="none" stroke="${palette.ink}" stroke-opacity="0.22" stroke-width="2" />
  </g>
  <g transform="translate(64 68)">
    <rect x="0" y="0" width="${subtitle.length * 11 + 46}" height="42" rx="21" fill="${palette.ink}" />
    <text x="23" y="28" font-family="Inter, Arial, sans-serif" font-weight="700" font-size="17" letter-spacing="2" fill="${palette.bg}">${esc(subtitle.toUpperCase())}</text>
  </g>
  <g transform="translate(${isHero ? 560 : 0} ${isHero ? 260 : 120}) scale(${isHero ? 0.72 : 1})">
    ${garment(kind, palette.ink, palette.accent, palette.accent2, palette.soft)}
  </g>
  ${titleLines}
  <g transform="translate(64 ${height - 108})">
    <line x1="0" y1="0" x2="${width - 128}" y2="0" stroke="${palette.ink}" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="6 10" />
    <text x="0" y="44" font-family="Inter, Arial, sans-serif" font-weight="600" font-size="20" letter-spacing="4" fill="${palette.ink}" opacity="0.82">FCOM KIDS · FASHION COMFORT</text>
    <circle cx="${width - 160}" cy="28" r="22" fill="${palette.accent2}" />
    <path d="M${width - 172} 28 L${width - 164} 36 L${width - 148} 20" fill="none" stroke="${palette.ink}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
  </g>
</svg>`;

  return new Response(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}

// The pinned core's public API returns finished SVGs, including on errors.
// Its fetchers give us the same counts and rank, and reject on API errors.
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { ArcadeRenderer } from "./game/dist/pacman-contribution-graph.min.js";

const core = import.meta.resolve("@stats-organization/github-readme-stats-core");
const { fetchStats } = await import(new URL("./fetchers/stats.js", core));
const { fetchTopLanguages } = await import(new URL("./fetchers/top-languages.js", core));
const username = "candygoogy";
const out = process.argv[2] ?? "dist";
const pace = 1.5; // How many times slower than the renderer the game plays.
const themes = {
  light: {
    canvas: "#ffffff", bg: "#f8f5ef", ink: "#232223", accent: "#8c4933", track: "#e3dbd4", muted: "#625b5a",
    grid: ["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"],
  },
  dark: {
    canvas: "#0d1117", bg: "#1a191d", ink: "#f3f2f1", accent: "#ffbd96", track: "#433941", muted: "#c6c6ca",
    grid: ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"],
  },
};

function cards(c, mobile, stats, languages) {
  const w = mobile ? 360 : 410, h = 246;
  const [width, height] = mobile ? [w, 2*h + 12] : [2*w + 12, h];
  const rows = [
    ["Stars earned", stats.totalStars, "M9 1l2.4 5 5.6.8-4 4 .9 5.6L9 13.7l-4.9 2.7.9-5.6-4-4L6.6 6Z"],
    ["Commits", stats.totalCommits, "M1 9h4m8 0h4M5 9a4 4 0 1 0 8 0 4 4 0 1 0-8 0"],
    ["Pull requests", stats.totalPRs, "M4 6v6M4 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4M4 12a2 2 0 1 0 0 4 2 2 0 0 0 0-4M14 12a2 2 0 1 0 0 4 2 2 0 0 0 0-4M14 12V7q0-3-3-3H9m2-2L9 4l2 2"],
    ["Issues", stats.totalIssues, "M2 9a7 7 0 1 0 14 0 7 7 0 1 0-14 0M9 8a1 1 0 1 0 0 2 1 1 0 0 0 0-2"],
    ["Repositories", stats.contributedTo, "M15 16H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10v10H5a2 2 0 0 0-2 2m10-2v4M6 5h4"],
  ];
  const { level, percentile } = stats.rank;
  const total = languages.reduce((sum, lang) => sum + lang.size, 0);
  if (!/^[SABC][+-]?$/.test(level) || !Number.isFinite(percentile) || percentile < 0 || percentile > 100 ||
      rows.some(([, n]) => !Number.isSafeInteger(n) || n < 0) || !total ||
      languages.some(l => !l.name || !Number.isSafeInteger(l.size) || l.size < 0)) {
    throw new Error("Missing or invalid profile data");
  }

  const panel = (title) => `<rect width="${w}" height="${h}" rx="14" fill="${c.bg}"/>
    <text x="21" y="36" font-weight="700" font-size="21" fill="${c.accent}">${title}</text>`;
  const counts = rows.map(([label, count, icon], i) => {
    const y = 73 + 33*i;
    const value = count.toLocaleString("en-US", count >= 1e6 ? { notation: "compact", maximumSignificantDigits: 3 } : {});
    return `<path transform="translate(21 ${y-15})" d="${icon}" fill="none" stroke="${c.accent}" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.7"/>
      <text x="49" y="${y}">${label}</text>
      <text x="${w-120}" text-anchor="end" y="${y}" font-weight="700">${value}</text>`;
  }).join("\n");

  const palette = ["#ea986e", "#9b8ddd", "#ebc067", "#54b4aa", "#829fea", "#d87693"];
  let x = 22;
  const list = languages.map(({ name, size }, i) => {
    const y = 94 + i*26, pct = 100*size/total, length = (w-44)*size/total;
    const label = name.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    const fit = name.length > 18 ? ` textLength="${w-145}" lengthAdjust="spacingAndGlyphs"` : "";
    const item = `<rect clip-path="url(#bar)" x="${x}" y="52" width="${length}" height="12" fill="${palette[i]}"/>
      <circle cx="28" cy="${y-6}" r="5.5" fill="${palette[i]}"/>
      <text x="45" y="${y}"${fit}>${label}</text>
      <text text-anchor="end" x="${w-22}" y="${y}" font-weight="600">${pct.toFixed(2)}%</text>`;
    x += length;
    return item;
  }).join("\n");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="system-ui, sans-serif" font-size="17" fill="${c.ink}" style="font-variant-numeric:tabular-nums">
  ${panel("Public activity")}
  ${counts}
  <text x="49" y="225" font-size="14" fill="${c.muted}">contributed to in the past year</text>
  <g transform="translate(${w-64} 121)" text-anchor="middle">
    <circle r="39" fill="none" stroke="${c.track}" stroke-width="7"/>
    <circle r="39" fill="none" stroke="${c.accent}" stroke-width="7" stroke-linecap="round" transform="rotate(-90)" pathLength="100" stroke-dasharray="${100-percentile} 100"/>
    <text y="10" font-size="30" font-weight="700">${level}</text>
    <text y="67" font-size="15" fill="${c.muted}">Rank</text>
  </g>
  <g transform="translate(${mobile ? 0 : w+12} ${mobile ? h+12 : 0})">
    ${panel("Most used languages")}
    <clipPath id="bar"><rect x="22" y="52" width="${w-44}" height="12" rx="6"/></clipPath>
    ${list}
  </g>
</svg>`;
}

// The pinned renderer returns its simulation history. Compare real runs on the same calendar.
function score({ gameHistory, explosionEvents: blasts, cellEvents, nextBombId }) {
  if (gameHistory.length !== 401 || !cellEvents.length || blasts.length < 45) return -Infinity;

  // Include the gap between the last blast and the next loop's first.
  let previous = blasts.at(-1).frameIndex - (gameHistory.length - 1);
  let gap = 0, left = 0;
  const columns = new Set();
  for (const { frameIndex, x } of blasts) {
    gap = Math.max(gap, frameIndex - previous);
    previous = frameIndex;
    columns.add(x);
    if (x < 27) left++;
  }
  const first = blasts[0].frameIndex;
  if (first > 18 || gap > 25) return -Infinity;

  const close = gameHistory.filter(({ players: [a, b] }) =>
    Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 7).length;
  // Reward damage, movement across both phone strips and frequent encounters.
  const spread = columns.size + Math.min(left, blasts.length - left, 16);
  return 3 * cellEvents.length + nextBombId + spread + close / 12 - 5 * first - 12 * gap;
}

// The renderer fetches the same GraphQL calendar on every start. Keep one parsed
// response for this batch, then restore fetch even if a simulation fails.
async function bomberman() {
  const request = globalThis.fetch;
  let calendar, best, high = -Infinity;
  globalThis.fetch = async (url, options) => {
    if (url !== "https://api.github.com/graphql") throw new Error("Unexpected game request");
    if (!calendar) {
      const response = await request(url, options);
      if (!response.ok) throw new Error(`Contribution calendar failed: ${response.status}`);
      calendar = await response.json();
    }
    return { ok: true, json: async () => calendar };
  };
  try {
    for (let i = 0; i < 288; i++) {
      let svg;
      const run = await new ArcadeRenderer({
        game: "bomberman", platform: "github", username, gameTheme: "github",
        githubSettings: { accessToken: process.env.PAT_1 },
        svgCallback: s => { svg = s; },
      }).start();
      const value = score(run);
      if (value > high) {
        high = value;
        best = svg;
      }
    }
  } finally {
    globalThis.fetch = request;
  }
  if (!best) throw new Error("No full game with sustained action on this calendar");
  return best;
}

// Preserve the renderer's pooled effects. Both phone strips crop the same animation.
function board(svg, c, mobile) {
  const months = [...svg.matchAll(/<text x="(\d+)" [^>]*>([A-Za-z]+)<\/text>/g)];
  const background = svg.indexOf('<rect width="100%" height="100%"');
  const grid = svg.indexOf('<defs><pattern id="bm-grid"');
  if (months.length < 12 || background < 0 || grid < background || !svg.endsWith("</svg>") ||
      !svg.includes('width="1166" height="154" fill="url(#bm-grid)"') ||
      !svg.includes('id="bomb-0"') || !svg.includes('id="bm-explosion-shape-0-center"') ||
      !svg.includes('id="player-1"') || !svg.includes('id="player-2"') || !svg.includes("<animateTransform")) {
    throw new Error("Unexpected contribution graph format");
  }
  const width = mobile ? 594 : 1166, height = mobile ? 414 : 194;
  // WebKit freezes animateTransform inside a cloned board. Share the artwork,
  // but place the animation tracks directly in each viewport.
  const body = svg.slice(grid, -6).replace(/ dur="(\d+)ms"/g, (_, ms) => ` dur="${ms*pace}ms"`).replace(/#[\da-f]{6}\b/g, hex => c.grid[themes.light.grid.indexOf(hex)] ?? hex);
  const defs = /<defs>.*?<\/defs>/gs;
  const game = body.replace(defs, "");
  function strip(start, y) {
    const labels = months.map(([, pos, label], i) => {
      const x = Number(pos)-10-start;
      if (x < 0 || x > width-54 || Number(months[i+1]?.[1])-Number(pos) < 54) return "";
      return `<text x="${x}" y="22">${label}</text>`;
    }).join("");
    const tracks = start ? game.replace(/ id="[^"]+"/g, "") : game;
    return `<svg y="${y}" width="${width}" height="194" overflow="hidden">${labels}<svg y="22" width="${width}" height="169" overflow="hidden"><g transform="translate(${-start} 0)" shape-rendering="crispEdges">${tracks}</g></svg></svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="system-ui,sans-serif" font-size="${mobile ? 23 : 19}" fill="${c.muted}">
    ${svg.slice(svg.indexOf("<style>"), background)}
    ${body.match(defs).join("")}
    <rect width="100%" height="100%" fill="${c.canvas}"/>
    ${strip(0, 0)}${mobile ? strip(width, 220) : ""}
  </svg>`;
}

// GitHub discards width constraints on theme sources, so the phone SVG follows its embedding page.
function phoneTheme(svg, file) {
  const grid = c => file === "bomberman" ? c.grid : [];
  const keys = ["canvas", "bg", "ink", "accent", "track", "muted"];
  const colors = c => [...keys.map(key => c[key]), ...grid(c)];
  const rule = c => ":root{" + colors(c).map((hex, i) => `--c${i}:${hex};`).join("") + "}";
  const style = `<style>${rule(themes.light)}@media(prefers-color-scheme:dark){${rule(themes.dark)}}</style>`;
  colors(themes.light).forEach((hex, i) => { svg = svg.replaceAll(hex, `var(--c${i})`); });
  return svg.replace(">", ">" + style);
}

if (!process.env.PAT_1) throw new Error("Set PAT_1 to the workflow token for public data");
const stats = await fetchStats(username, true);
const languages = Object.values(await fetchTopLanguages(username)).slice(0, 6);
const game = await bomberman();
await mkdir(out, { recursive: true });
for (const [mode, colors] of Object.entries({ ...themes, mobile: themes.light })) {
  const mobile = mode === "mobile";
  const files = { stats: cards(colors, mobile, stats, languages), bomberman: board(game, colors, mobile) };
  for (const [file, svg] of Object.entries(files)) {
    await writeFile(join(out, `${file}-${mode}.svg`), mobile ? phoneTheme(svg, file) : svg);
  }
}

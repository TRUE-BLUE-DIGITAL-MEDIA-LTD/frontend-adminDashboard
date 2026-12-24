import { readdirSync, readFileSync } from "node:fs";
import { join, sep } from "node:path";
import colors from "tailwindcss/colors";
import { describe, expect, it } from "vitest";

/* Status labels and coloured buttons must reach 4.5:1 in both themes. Reads the class strings in
   the source, so a colour picked for one theme only fails here. */

type Rgb = [number, number, number];
const css = readFileSync(join(__dirname, "../styles/globals.css"), "utf8");
const tokens = (selector: string) => {
  const body = css.slice(css.indexOf(selector)).match(/\{([^}]*)\}/)![1];
  return Object.fromEntries(
    [...body.matchAll(/--([\w-]+): (\d+) (\d+) (\d+);/g)].map((m) => [m[1], m.slice(2, 5).map(Number) as Rgb]),
  );
};
const THEMES = { dark: tokens(":root"), light: tokens("html.light,") };
type Theme = keyof typeof THEMES;

function color(name: string, theme: Theme): Rgb | null {
  if (name === "white") return [255, 255, 255];
  const token = THEMES[theme][name];
  if (token) return token;
  const [hue, shade] = name.split("-");
  const hex = (colors as any)[hue]?.[shade];
  return hex ? (hex.match(/\w\w/g).map((c: string) => parseInt(c, 16)) as Rgb) : null;
}

const luminance = (rgb: Rgb) => {
  const [r, g, b] = rgb.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: Rgb, b: Rgb) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** The colour that wins for `kind` in this theme and state; a variant beats the plain class. */
function pick(classes: string[], kind: "bg" | "text", theme: Theme, state: "" | "hover" | "disabled") {
  let best: { rank: number; rgb: Rgb; alpha: number } | null = null;
  for (const cls of classes) {
    const parts = cls.split(":");
    const match = parts.pop()!.match(new RegExp(`^${kind}-([a-z]+(?:-[a-z0-9]+)?)(?:/(\\d+))?$`));
    const rgb = match && color(match[1], theme);
    if (!rgb) continue;
    if (parts.some((v) => v !== state && !(v === "dark" && theme === "dark"))) continue;
    const rank = parts.length;
    if (!best || rank >= best.rank) best = { rank, rgb, alpha: match[2] ? Number(match[2]) / 100 : 1 };
  }
  return best;
}

function failures(source: string) {
  const out: string[] = [];
  for (const [, text] of source.matchAll(/["`]([^"`]*)["`]/g)) {
    const classes = text.split(/\s+/);
    if (!classes.some((c) => /^bg-/.test(c)) || !classes.some((c) => /^text-/.test(c))) continue;
    if (classes.includes("text-fg-subtle")) continue; // quiet on purpose: a placeholder, not a status
    for (const theme of ["dark", "light"] as const) {
      for (const state of ["", "hover", "disabled"] as const) {
        if (classes.includes(`${state}:bg-main-color`)) continue; // the brand colour, not a status
        const fg = pick(classes, "text", theme, state);
        const bg = pick(classes, "bg", theme, state);
        if (!fg || !bg) continue;
        const panel = THEMES[theme].panel;
        const mix = (c: { rgb: Rgb; alpha: number }) => c.rgb.map((v, i) => v * c.alpha + panel[i] * (1 - c.alpha)) as Rgb;
        const ratio = contrast(mix(fg), mix(bg));
        if (ratio < 4.5) out.push(`${theme} ${state} ${ratio.toFixed(2)}: ${text.replace(/\s+/g, " ").trim()}`);
      }
    }
  }
  return out;
}

describe("status and button contrast", () => {
  it("finds a label made for one theme only", () => {
    expect(failures(`"bg-emerald-500/15 text-emerald-300"`)).toHaveLength(3);
    expect(failures(`"bg-blue-700 text-white disabled:bg-panel-raised"`)).toEqual([
      expect.stringMatching(/^light disabled 1\./),
    ]);
  });

  it.each([
    "app/landingPages/page.tsx",
    "app/link-audit/page.tsx",
    "app/manage-account/page.tsx",
    "app/site-content/[siteKey]/page.tsx",
    "components/Annoucement/AnnoucementTable.tsx",
    "components/analytics/CompareTable.tsx",
    "components/domain/domainLinkAudit.tsx",
    "components/domain/listDomain.tsx",
    "components/domain/speedFormat.ts",
    "components/everflow-reports/AdjustLeadRatesTable.tsx",
    "components/everflow-reports/bonusCaluator.tsx",
    "components/forms/accounts/assignPartner.tsx",
    "components/forms/accounts/updateBonusRate.tsx",
    "components/forms/createDeviceUser.tsx",
    "components/forms/createTagsOnSimcard.tsx",
    "components/forms/partners/PartnerTable.tsx",
    "components/forms/partners/assignDomain.tsx",
    "components/forms/partners/assignPhoneNumber.tsx",
    "components/forms/payslips/createPayslip.tsx",
    "components/forms/payslips/duplicatePayslip.tsx",
    "components/forms/payslips/updatePayslip.tsx",
    "components/simCard/showMessage.tsx",
    "components/simCard/simCard.tsx",
    "components/simCard/SimcardItem.tsx",
    "components/sms-getatext/SmsGetatextAccount.tsx",
  ])(
    "%s reaches 4.5:1 in both themes",
    (file) => {
      expect(failures(readFileSync(join(__dirname, "..", file), "utf8"))).toEqual([]);
    },
  );

  it("has no pale text without a darker colour for the light theme", () => {
    // Text on its own solid colour, the same in both themes.
    const onSolid = ["PartnerLeague.tsx", "SimcardItem.tsx"];
    const pale = /(?<![\w:-])(?!\S*dark:)(?:[\w-]+:)*text-(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|pink|rose)-[1-4]00\b/;
    const found = ["app", "components", "layouts"].flatMap((dir) =>
      readdirSync(join(__dirname, "..", dir), { recursive: true, encoding: "utf8" })
        .filter((file) => file.endsWith(".tsx") && !onSolid.includes(file.split(sep).pop()!))
        .filter((file) => pale.test(readFileSync(join(__dirname, "..", dir, file), "utf8")))
        .map((file) => `${dir}/${file}`),
    );
    expect(found).toEqual([]);
  });
});

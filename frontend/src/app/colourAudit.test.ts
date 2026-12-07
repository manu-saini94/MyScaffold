import { describe, expect, it } from "vitest";
import * as nodeFs from "node:fs";

interface Entry {
  name: string;
  isDirectory(): boolean;
}
const fs = nodeFs as unknown as {
  readdirSync(url: URL, opts: { withFileTypes: true }): Entry[];
  readFileSync(url: URL, enc: "utf8"): string;
};

// Phase B audit, group 4: these folders take every colour from the theme tokens (docs/theme-tokens.md).
const AUDITED = [
  "features/launcher",
  "features/unlock",
  "features/login",
  "features/profiles",
  "features/easter-eggs",
  "features/admin",
  "components/Rose",
  "components/Particles",
  "components/PetalTrail",
  "components/ClickEffects",
  "components/ProgressiveImage",
  "app",
];

function scssFiles(dir: string): string[] {
  return fs
    .readdirSync(new URL(`../${dir}/`, import.meta.url), {
      withFileTypes: true,
    })
    .flatMap((e) => {
      if (e.isDirectory()) return scssFiles(`${dir}/${e.name}`);
      return e.name.endsWith(".module.scss") ? [`${dir}/${e.name}`] : [];
    });
}

const read = (file: string) =>
  fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const stripComments = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
const files = AUDITED.flatMap(scssFiles);

describe("module.scss colour audit (launcher, unlock, profiles, easter-eggs, admin, Rose, Particles, ClickEffects, ProgressiveImage, app)", () => {
  it("finds the stylesheets it audits", () => {
    expect(files.length).toBeGreaterThanOrEqual(10);
  });

  it.each(files)("%s has no colour literals or theme selectors", (file) => {
    const css = stripComments(read(file));
    expect(css.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).toEqual([]);
    expect(
      css.match(/\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/gi) ?? [],
    ).toEqual([]);
    expect(
      css.match(/\[data-(?:theme|midnight|palette|mode)\b/g) ?? [],
    ).toEqual([]);
  });
});

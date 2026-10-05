// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { Particles } from "./Particles";
import { readTokenColors } from "./cssColors";
import { playBurst, disposeBursts } from "../ClickEffects/clickEngine";

const frames: FrameRequestCallback[] = [];
let tokens: Record<string, string> = {};
let fills: unknown[] = [];

beforeEach(() => {
  frames.length = 0;
  fills = [];
  tokens = {
    "--accent": "rgb(1, 2, 3)",
    "--accent-2": "rgb(4, 5, 6)",
    "--gold-2": "rgb(7, 8, 9)",
    "--gold-3": "rgb(10, 11, 12)",
  };
  vi.spyOn(window, "getComputedStyle").mockImplementation(
    () =>
      ({
        getPropertyValue: (name: string) => ` ${tokens[name] ?? ""} `,
      }) as unknown as CSSStyleDeclaration,
  );
  window.matchMedia = vi
    .fn()
    .mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k in t ? t[k] : vi.fn()),
    set: (t, k: string, v) => {
      if (k === "fillStyle") fills.push(v);
      t[k] = v;
      return true;
    },
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    ctx as unknown as CanvasRenderingContext2D,
  );
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) =>
    frames.push(cb),
  );
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
});

afterEach(() => {
  disposeBursts();
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const runFrame = () => frames.shift()?.(performance.now() + 16);

describe("canvas colours come from CSS variables", () => {
  it("readTokenColors trims the computed value and falls back to currentColor", () => {
    expect(readTokenColors(["accent", "nope"])).toEqual({
      accent: "rgb(1, 2, 3)",
      nope: "currentColor",
    });
  });

  it("Particles paints with --accent / --accent-2 and re-reads them when the tone changes", () => {
    const { rerender } = render(<Particles kind="petals" tone="royal-light" />);
    runFrame();
    expect(fills.length).toBeGreaterThan(0);
    expect(new Set(fills)).toEqual(new Set(["rgb(1, 2, 3)", "rgb(4, 5, 6)"]));

    tokens = {
      ...tokens,
      "--accent": "rgb(201, 202, 203)",
      "--accent-2": "rgb(204, 205, 206)",
    };
    fills = [];
    rerender(<Particles kind="petals" tone="royal-dark" />);
    runFrame();
    runFrame();
    expect(fills.length).toBeGreaterThan(0);
    expect(
      [...new Set(fills)].every(
        (f) => f === "rgb(201, 202, 203)" || f === "rgb(204, 205, 206)",
      ),
    ).toBe(true);
  });

  it("tap bursts read hearts from --accent and sparkles from --gold-2 / --gold-3 on every burst", () => {
    playBurst("hearts", 10, 10);
    runFrame();
    expect(new Set(fills)).toEqual(new Set(["rgb(1, 2, 3)", "rgb(4, 5, 6)"]));

    fills = [];
    tokens = {
      ...tokens,
      "--gold-2": "rgb(70, 80, 90)",
      "--gold-3": "rgb(100, 110, 120)",
    };
    playBurst("sparkle", 20, 20);
    runFrame();
    const sparkle = new Set(fills);
    expect(
      sparkle.has("rgb(70, 80, 90)") || sparkle.has("rgb(100, 110, 120)"),
    ).toBe(true);
  });
});

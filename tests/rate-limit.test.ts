import { describe, expect, it } from "vitest";
import { nextWindow } from "../src/lib/rate-limit";

describe("límite de envíos", () => {
  it("cuenta hasta el tope y se reinicia al vencer la ventana", () => {
    let window = nextWindow(undefined, 0, 2, 100).window;
    window = nextWindow(window, 10, 2, 100).window;
    expect(window.count).toBe(2);
    expect(nextWindow(window, 50, 2, 100).allowed).toBe(false);
    expect(nextWindow(window, 101, 2, 100)).toEqual({ allowed: true, window: { count: 1, resetAt: 201 } });
  });
});

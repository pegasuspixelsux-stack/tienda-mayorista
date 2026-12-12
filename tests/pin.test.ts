import { describe, expect, it } from "vitest";
import { hashPin, verifyPin } from "../src/lib/firebase-server/pin";

describe("PIN mayorista", () => {
  const stored = hashPin("4821", "pepper");

  it("acepta el PIN correcto y rechaza los demás", () => {
    expect(verifyPin("4821", stored, "pepper")).toBe(true);
    expect(verifyPin("4822", stored, "pepper")).toBe(false);
    expect(verifyPin("4821", stored, "otro")).toBe(false);
  });

  it("no guarda el PIN en claro y usa sal distinta cada vez", () => {
    expect(stored.pinHash).not.toContain("4821");
    expect(hashPin("4821", "pepper").pinHash).not.toBe(stored.pinHash);
  });

  it("exige 4 dígitos y un pepper", () => {
    expect(() => hashPin("12345", "pepper")).toThrow();
    expect(() => hashPin("1234", "")).toThrow();
    expect(verifyPin("abcd", stored, "pepper")).toBe(false);
  });
});

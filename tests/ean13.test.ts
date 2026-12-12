import { describe, expect, it } from "vitest";
import { encodeEAN13, generateEAN13, validateEAN13 } from "../src/lib/ean13";

describe("validateEAN13", () => {
  it.each(["4006381333931", "5901234123457", "2000000000015"])("acepta %s", (code) => {
    expect(validateEAN13(code)).toBe(true);
  });

  it.each([
    "4006381333932", // dígito verificador erróneo
    "400638133393", // 12 dígitos
    "40063813339310", // 14 dígitos
    "400638133393a",
    " 4006381333931",
    "",
  ])("rechaza %j", (code) => {
    expect(validateEAN13(code)).toBe(false);
  });
});

describe("generateEAN13", () => {
  it("usa el prefijo interno 200, 9 dígitos de secuencia y el verificador", () => {
    expect(generateEAN13(undefined, 1)).toBe("2000000000015");
    const code = generateEAN13("200", 123456789);
    expect(code.slice(0, 12)).toBe("200123456789");
    expect(validateEAN13(code)).toBe(true);
  });

  it("admite otros prefijos de uso interno", () => {
    const code = generateEAN13("29", 7);
    expect(code.slice(0, 12)).toBe("290000000007");
    expect(validateEAN13(code)).toBe(true);
  });

  it("rechaza prefijos o secuencias que no caben", () => {
    expect(() => generateEAN13("2a0", 1)).toThrow();
    expect(() => generateEAN13("200", 1_000_000_000)).toThrow();
    expect(() => generateEAN13("200", -1)).toThrow();
    expect(() => generateEAN13("200", 1.5)).toThrow();
  });
});

describe("encodeEAN13", () => {
  it("genera 95 módulos con sus guardas", () => {
    const bits = encodeEAN13("5901234123457");
    expect(bits).toHaveLength(95);
    expect(bits.slice(0, 3)).toBe("101");
    expect(bits.slice(45, 50)).toBe("01010");
    expect(bits.slice(92)).toBe("101");
  });

  it("aplica la paridad L/G del primer dígito", () => {
    // Primer dígito 5 -> LGGLLG; el segundo dígito (9) va en L.
    expect(encodeEAN13("5901234123457").slice(3, 10)).toBe("0001011");
    // Tercer dígito (0) en G.
    expect(encodeEAN13("5901234123457").slice(10, 17)).toBe("0100111");
  });

  it("no codifica un código inválido", () => {
    expect(() => encodeEAN13("4006381333932")).toThrow();
  });
});

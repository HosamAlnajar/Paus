import { describe, expect, it } from "vitest";
import { childInputSchema, pairRequestSchema, safeNextPath, setStatusSchema } from "@/lib/validation";

describe("validation", () => {
  it("strips control characters and enforces length", () => {
    const r = childInputSchema.parse({
      displayName: "  Ali\r\n ",
      avatarEmoji: "🦊",
      avatarColor: "sky",
      birthYear: "",
      theme: "faces",
      allowRed: true,
      lowStimulation: false,
    });
    expect(r.displayName).toBe("Ali");
    expect(r.birthYear).toBeNull();
    expect(() =>
      childInputSchema.parse({ ...r, displayName: "x".repeat(31) }),
    ).toThrow();
    expect(() => childInputSchema.parse({ ...r, avatarEmoji: "<script>" })).toThrow();
  });

  it("limits tasks to three", () => {
    expect(() =>
      setStatusSchema.parse({
        childId: "cabcdefghij1",
        status: "red",
        taskTemplateIds: ["cabcdefghij1", "cabcdefghij2", "cabcdefghij3", "cabcdefghij4"],
      }),
    ).toThrow();
  });

  it("accepts only 6-digit pairing codes", () => {
    expect(pairRequestSchema.parse({ code: "123 456" }).code).toBe("123456");
    expect(() => pairRequestSchema.parse({ code: "12345a" })).toThrow();
  });

  it("only allows relative redirect targets", () => {
    expect(safeNextPath("/invite/abc")).toBe("/invite/abc");
    expect(safeNextPath("//evil.example")).toBe("/app");
    expect(safeNextPath("https://evil.example")).toBe("/app");
    expect(safeNextPath("/\\evil.example")).toBe("/app");
  });
});

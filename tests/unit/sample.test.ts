import { describe, expect, it } from "vitest";
import sv from "../../messages/sv.json";

describe("messages", () => {
  it("has the core Swedish status strings", () => {
    expect(sv.status.green).toBe("Allt är bra");
    expect(sv.pause.button).toBe("Jag behöver en paus");
  });
});

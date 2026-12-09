import { interestLabel } from "@sip-and-speak/contracts";
import { describe, expect, it } from "vitest";

// Guards the partner page against regressing to raw interest slugs, and
// proves the web toolchain resolves the shared contracts package at runtime.
describe("interestLabel", () => {
  it("maps slugs to the same human labels the native app shows", () => {
    expect(interestLabel("modern_art")).toBe("Art");
    expect(interestLabel("tech_coding")).toBe("Tech");
    expect(interestLabel("grocery_shopping")).toBe("Grocery shopping");
    expect(interestLabel("pronunciation_practice")).toBe("Pronunciation");
  });

  it("passes unknown slugs through", () => {
    expect(interestLabel("underwater_basket_weaving")).toBe(
      "underwater_basket_weaving"
    );
  });
});

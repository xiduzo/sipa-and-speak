/**
 * Named colors for values that must stay in a `style` prop (dynamic or
 * computed styles). Prefer NativeWind token classes from `global.css`
 * (`bg-brand-gold`, `text-brand-foreground`, …) for static styling; the
 * `brand*` entries below mirror those tokens for the dynamic cases only.
 */
export const colors = {
  // Mirrors of global.css tokens (keep in sync)
  brandForeground: "#2C1810",
  brandGold: "#F2C94C",
  brandInput: "#F5EFE8",
  white: "#FFFFFF",
  transparent: "transparent",

  // Neutrals
  ink: "#1A1A1A",
  brandForegroundPressed: "#3D2318",
  mutedText: "#8A7570",
  bodyText: "#5C4A3F",
  bodyTextSoft: "#5A4A42",
  inputAlt: "#F5F0EB",
  chipBg: "#F0E5DA",
  selectedBg: "#EAE0D4",
  creamBorder: "#FAF6F1",
  highlightBg: "#FFF9EC",

  // Gold states
  goldPressed: "#DFB83A",
  goldDisabled: "#D4C898",
  amberText: "#9B6B3A",

  // Warnings / errors
  warningText: "#C0876A",
  warningBg: "#FDF0ED",
  error: "#C0392B",
  errorSoft: "#E57373",
  destructiveLink: "#B0463C",
  destructiveBorder: "#B36B5E",
  destructiveText: "#7A3B30",

  // Translucent overlays
  white85: "rgba(255,255,255,0.85)",
  white55: "rgba(255,255,255,0.55)",
  white18: "rgba(255,255,255,0.18)",
  white12: "rgba(255,255,255,0.12)",
  black25: "rgba(0,0,0,0.25)",
  black18: "rgba(0,0,0,0.18)",
  black08: "rgba(0,0,0,0.08)",
} as const;

/** Background of the primary gold CTA for its disabled / pressed state. */
export function goldButtonBackground(
  disabled: boolean | undefined,
  pressed: boolean
): string {
  if (disabled) {
    return colors.goldDisabled;
  }
  return pressed ? colors.goldPressed : colors.brandGold;
}

import { cn, SPACING_PATTERNS } from "./utils";

/** Radius, padding and font size of the text-like form controls, by `controlSize`. */
export const CONTROL_SIZE_CLASS_NAMES = {
  sm: cn("rounded-lg", SPACING_PATTERNS.controlSm, "text-ui-xs"),
  md: cn("rounded-xl", SPACING_PATTERNS.controlMd, "text-ui-sm")
} as const;

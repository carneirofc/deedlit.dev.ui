"use client";

import { forwardRef, type InputHTMLAttributes } from "react";

import { CONTROL_SIZE_CLASS_NAMES } from "./lib/control-size";
import { cn } from "./utils";

export type TextInputSize = "sm" | "md";

export type TextInputProps = InputHTMLAttributes<HTMLInputElement> & {
  controlSize?: TextInputSize;
};

const BASE_CLASS_NAME = "cyber-input outline-none";

const TextInput = forwardRef<HTMLInputElement, TextInputProps>(function TextInput(
  { className, controlSize = "md", ...props },
  ref
) {
  return (
    <input
      ref={ref}
      className={cn(BASE_CLASS_NAME, CONTROL_SIZE_CLASS_NAMES[controlSize], className)}
      {...props}
    />
  );
});

export default TextInput;

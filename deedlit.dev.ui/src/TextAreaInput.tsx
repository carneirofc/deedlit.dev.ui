"use client";

import { forwardRef, type TextareaHTMLAttributes } from "react";

import { CONTROL_SIZE_CLASS_NAMES } from "./lib/control-size";
import { cn } from "./utils";

export type TextAreaInputSize = "sm" | "md";

export type TextAreaInputProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  controlSize?: TextAreaInputSize;
};

const BASE_CLASS_NAME = "cyber-input resize-y outline-none";

const TextAreaInput = forwardRef<HTMLTextAreaElement, TextAreaInputProps>(function TextAreaInput(
  { className, controlSize = "md", ...props },
  ref
) {
  return (
    <textarea
      ref={ref}
      className={cn(BASE_CLASS_NAME, CONTROL_SIZE_CLASS_NAMES[controlSize], className)}
      {...props}
    />
  );
});

export default TextAreaInput;

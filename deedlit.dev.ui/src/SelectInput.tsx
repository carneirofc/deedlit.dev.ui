"use client";

import { forwardRef, type SelectHTMLAttributes } from "react";

import { CONTROL_SIZE_CLASS_NAMES } from "./lib/control-size";
import { cn } from "./utils";

export type SelectInputSize = "sm" | "md";

export type SelectInputProps = SelectHTMLAttributes<HTMLSelectElement> & {
  controlSize?: SelectInputSize;
};

const BASE_CLASS_NAME = "cyber-input outline-none";

const SelectInput = forwardRef<HTMLSelectElement, SelectInputProps>(function SelectInput(
  { className, controlSize = "md", ...props },
  ref
) {
  return (
    <select
      ref={ref}
      className={cn(BASE_CLASS_NAME, CONTROL_SIZE_CLASS_NAMES[controlSize], className)}
      {...props}
    />
  );
});

export default SelectInput;

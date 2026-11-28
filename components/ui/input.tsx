"use client"

import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "cn"
import { normalizeDigits } from "@/utils/digits"
import { normalizeInputDigits } from "@/utils/input-digits"

function Input({ className, type, onChange, inputMode, value, defaultValue, ...props }: React.ComponentProps<"input">) {
  const numeric = type === "number"
  const normalize = !type || ["number", "text", "tel", "search", "email"].includes(type)
  const normalizeValue = (value: React.ComponentProps<"input">["value"]) =>
    normalize && typeof value === "string" ? normalizeDigits(value) : value
  return (
    <InputPrimitive
      type={numeric ? "text" : type}
      inputMode={inputMode ?? (numeric ? "decimal" : undefined)}
      value={normalizeValue(value)}
      defaultValue={normalizeValue(defaultValue)}
      onChange={(event) => {
        if (normalize) normalizeInputDigits(event)
        onChange?.(event)
      }}
      data-slot="input"
      className={cn(
        "h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    />
  )
}

export { Input }

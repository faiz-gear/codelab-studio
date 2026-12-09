import { Button, type ButtonProps } from "./button/button";
import type { Ref } from "react";

function variantFromClasses(className: string | undefined): NonNullable<ButtonProps["variant"]> {
  const classes = className?.split(/\s+/) ?? [];
  if (classes.includes("btn--primary")) return "primary";
  if (classes.includes("btn--secondary")) return "secondary";
  if (classes.some((name) => name.includes("danger"))) return "danger";
  return "ghost";
}

function sizeFromClasses(className: string | undefined): NonNullable<ButtonProps["size"]> {
  const classes = className?.split(/\s+/) ?? [];
  if (classes.includes("btn--lg")) return "lg";
  if (classes.includes("btn--md")) return "md";
  return "sm";
}

function pillFromClasses(className: string | undefined): boolean {
  const classes = className?.split(/\s+/) ?? [];
  return classes.includes("btn--pill") || classes.includes("btn--lg");
}

export function ArcButton({
  className,
  variant,
  size,
  pill,
  morph = false,
  ref,
  ...props
}: ButtonProps & { ref?: Ref<HTMLButtonElement> }) {
  return (
    <Button
      {...props}
      ref={ref}
      className={["arc-action-button", className].filter(Boolean).join(" ")}
      variant={variant ?? variantFromClasses(className)}
      size={size ?? sizeFromClasses(className)}
      pill={pill ?? pillFromClasses(className)}
      morph={morph}
    />
  );
}

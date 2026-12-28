import type { ComponentProps, FormEventHandler, ReactNode, Ref } from "react";

import styles from "./AskField.module.css";

import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";

/**
 * The site's one big question: a white field on a cover with its button
 * inside it. Home and Start a project ask with it. It is a plain form, so it
 * still goes somewhere before the page's script runs.
 */
export function AskField({
  id,
  name,
  label,
  action,
  button,
  onSubmit,
  className,
  ref,
  ...input
}: {
  id: string;
  /** The field's name in the address when the plain form is sent. */
  name: string;
  /** What to type, for assistive tech; the placeholder is only an example. */
  label: string;
  action: string;
  /** The submit button. */
  button: ReactNode;
  onSubmit: FormEventHandler<HTMLFormElement>;
  className?: string | undefined;
  ref?: Ref<HTMLInputElement>;
} & Omit<ComponentProps<typeof Input>, "onSubmit" | "variant" | "size">) {
  return (
    <form
      action={action}
      className={cn(styles["ask"], className)}
      onSubmit={onSubmit}
    >
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Input
        {...input}
        ref={ref}
        id={id}
        name={name}
        variant="surface"
        className={styles["field"]}
        maxLength={500}
        autoComplete="off"
      />
      {button}
    </form>
  );
}

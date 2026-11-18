/** Key - a key cap. `on` says what it sits on, which decides how it is cut. */

export function Key({
  children,
  on,
}: {
  children: string;
  on?: "sunk" | "dark" | "darker" | "blue" | undefined;
}) {
  return (
    <kbd data-slot="key" data-on={on} aria-hidden>
      {children}
    </kbd>
  );
}

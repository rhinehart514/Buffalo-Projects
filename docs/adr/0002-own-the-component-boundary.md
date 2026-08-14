# Own the Buffalo Projects component boundary

Buffalo Projects keeps Base UI as its accessible behavioral substrate, uses
shadcn selectively as a source of inspectable interaction recipes, and uses
Mobbin only for sourced flow and composition references. Every accepted recipe
is adapted behind a Buffalo-owned component API and fully translated into the
eggshell, ink, cobalt, Geist, sizing, and motion system; feature code does not
import an external visual system directly. This avoids duplicating the existing
library or inheriting a generic shadcn identity while still benefiting from
maintained primitives and patterns proven in real products.

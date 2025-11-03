/**
 * SlideIn - Slide-in animation from different directions
 * Useful for sidebars, notifications, and directional content
 */

"use client";

import { motion } from "framer-motion";
import type { HTMLMotionProps } from "framer-motion";

import { slideInLeft, slideInRight } from "@/lib/motion";

type Direction = "left" | "right";

interface SlideInProps extends Omit<HTMLMotionProps<"div">, "initial" | "animate"> {
  direction?: Direction;
  delay?: number;
}

const variantMap = {
  left: slideInLeft,
  right: slideInRight,
};

export function SlideIn({
  direction = "left",
  delay = 0,
  children,
  ...props
}: SlideInProps) {
  const variant = variantMap[direction];

  const customVariant = {
    ...variant,
    animate: {
      ...variant.animate,
      transition: {
        ...variant.animate.transition,
        ...(delay && { delay }),
      },
    },
  };

  return (
    <motion.div
      initial="initial"
      whileInView="animate"
      viewport={{ once: true }}
      variants={customVariant}
      {...props}
    >
      {children}
    </motion.div>
  );
}

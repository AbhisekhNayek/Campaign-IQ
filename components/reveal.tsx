"use client";
import { motion, useReducedMotion } from "motion/react";
export function Reveal({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={false}
      animate={{ y: 0 }}
      whileHover={reduced ? undefined : { y: -2 }}
      transition={{ duration: 0.18 }}
    >
      {children}
    </motion.div>
  );
}

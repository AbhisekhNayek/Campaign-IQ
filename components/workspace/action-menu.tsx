"use client";
import { useId, useRef, type ReactNode } from "react";
import { Ellipsis } from "lucide-react";

export function ActionMenu({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const id = useId(),
    trigger = useRef<HTMLButtonElement>(null),
    menu = useRef<HTMLDivElement>(null);
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="icon-btn action-trigger"
        aria-label={label}
        title={label}
        popoverTarget={id}
        onClick={(e) => {
          const button = e.currentTarget.getBoundingClientRect();
          const panel = menu.current;
          if (!panel) return;
          panel.style.left = Math.max(8, button.right - 172) + "px";
          const above = button.bottom + 200 > window.innerHeight;
          panel.style.top = above ? "auto" : button.bottom + 5 + "px";
          panel.style.bottom = above
            ? window.innerHeight - button.top + 5 + "px"
            : "auto";
        }}
      >
        <Ellipsis size={18} />
      </button>
      <div
        className="action-menu"
        id={id}
        ref={menu}
        popover="auto"
        role="group"
        aria-label={label}
        onClick={(e) => {
          if (e.target instanceof Element && e.target.closest("button")) {
            e.currentTarget.hidePopover();
            trigger.current?.focus();
          }
        }}
      >
        {children}
      </div>
    </>
  );
}

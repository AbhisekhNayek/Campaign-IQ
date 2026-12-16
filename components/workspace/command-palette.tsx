"use client";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight, Command, Search, X, type LucideIcon } from "lucide-react";

export type CommandItem = {
  label: string;
  group: string;
  icon: LucideIcon;
  run: () => void;
};

export function CommandPalette({
  commands,
  open,
  setOpen,
}: {
  commands: CommandItem[];
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const matches = commands.filter((item) =>
    query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .every((term) =>
        (item.label + " " + item.group).toLowerCase().includes(term),
      ),
  );
  useEffect(() => {
    const element = dialog.current;
    if (open && element && !element.open) {
      setQuery("");
      setSelected(0);
      element.showModal();
      input.current?.focus();
    } else if (!open && element?.open) element.close();
  }, [open]);

  function choose(item: CommandItem) {
    setOpen(false);
    item.run();
  }
  function keyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!matches.length) return;
    if (event.key === "Enter") {
      event.preventDefault();
      choose(matches[selected]);
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const index =
        (selected + (event.key === "ArrowDown" ? 1 : -1) + matches.length) %
        matches.length;
      setSelected(index);
      document
        .getElementById(listId + "-" + index)
        ?.scrollIntoView({ block: "nearest" });
    }
  }
  return (
    <dialog
      ref={dialog}
      className="command-dialog"
      aria-label="Command palette"
      onClose={() => setOpen(false)}
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="command-input">
        <Search size={19} />
        <input
          ref={input}
          aria-label="Search commands"
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={
            matches.length ? listId + "-" + selected : undefined
          }
          value={query}
          placeholder="Search pages and actions…"
          onChange={(e) => {
            setQuery(e.target.value);
            setSelected(0);
          }}
          onKeyDown={keyDown}
        />
        <button
          type="button"
          className="icon-btn"
          aria-label="Close command palette"
          onClick={() => setOpen(false)}
        >
          <X size={17} />
        </button>
      </div>
      <div
        className="command-options"
        role="listbox"
        aria-label="Commands"
        id={listId}
      >
        {matches.length
          ? matches.map(({ label, group, icon: Icon, run }, index) => (
              <div
                key={label}
                id={listId + "-" + index}
                role="option"
                aria-selected={index === selected}
                onPointerMove={() => setSelected(index)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose({ label, group, icon: Icon, run })}
              >
                <Icon size={17} />
                <span>{label}</span>
                <small>{group}</small>
                <ArrowRight size={14} />
              </div>
            ))
          : null}
      </div>
      {!matches.length && (
        <p className="command-empty" role="status">
          No commands match your search.
        </p>
      )}
      <div className="command-footer">
        <span>
          <Command size={13} /> CampaignIQ
        </span>
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> Navigate <kbd>↵</kbd> Select <kbd>Esc</kbd> Close
        </span>
      </div>
    </dialog>
  );
}

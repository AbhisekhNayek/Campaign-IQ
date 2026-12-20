"use client";
import { useState, useEffect } from "react";
import { Moon, Sun } from "lucide-react";
export function PublicTheme() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    function sync() {
      try {
        const choice = JSON.parse(
          localStorage.getItem("ciq.preferences.v1") ?? "{}",
        ).theme;
        if (choice === "system")
          document.documentElement.classList.toggle("dark", media.matches);
      } catch {}
      setDark(document.documentElement.classList.contains("dark"));
    }
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  function toggle() {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    setDark(next);
    try {
      const prefs = JSON.parse(
        localStorage.getItem("ciq.preferences.v1") ?? "{}",
      );
      localStorage.setItem(
        "ciq.preferences.v1",
        JSON.stringify({
          currency: "USD",
          save: false,
          ...prefs,
          theme: next ? "dark" : "light",
        }),
      );
    } catch {}
  }
  return (
    <button
      type="button"
      className="icon-btn"
      onClick={toggle}
      aria-label="Toggle theme"
      title="Toggle theme"
    >
      {dark ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}

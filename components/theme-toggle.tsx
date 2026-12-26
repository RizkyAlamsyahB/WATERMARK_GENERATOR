"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { SYSTEM_THEME_QUERY, THEME_STORAGE_KEY } from "@/lib/theme";

export function ThemeToggle() {
  useEffect(() => {
    const system = window.matchMedia(SYSTEM_THEME_QUERY);
    const root = document.documentElement;

    function applySystemTheme() {
      if (!("themeManual" in root.dataset)) root.dataset.theme = system.matches ? "dark" : "light";
    }

    applySystemTheme();
    system.addEventListener("change", applySystemTheme);
    return () => system.removeEventListener("change", applySystemTheme);
  }, []);

  function toggleTheme() {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    root.dataset.themeManual = "";
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // The current tab can still switch themes when browser storage is blocked.
    }
  }

  return (
    <Button className="icon-button theme-toggle" onClick={toggleTheme} title="Ganti tema">
      <span className="theme-to-dark"><Moon size={16} aria-hidden="true" /><span className="sr-only">Aktifkan mode gelap</span></span>
      <span className="theme-to-light"><Sun size={16} aria-hidden="true" /><span className="sr-only">Aktifkan mode terang</span></span>
    </Button>
  );
}

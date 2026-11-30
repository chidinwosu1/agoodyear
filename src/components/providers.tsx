"use client";

import { useEffect } from "react";
import { useStore } from "@/lib/store";
import { Toasts } from "./toasts";

export function applyColorMode(mode: "system" | "light" | "dark") {
  const el = document.documentElement;
  if (mode === "system") delete el.dataset.theme;
  else el.dataset.theme = mode;
  try {
    localStorage.setItem("goodyear:theme", mode);
  } catch {}
}

export function Providers({ children }: { children: React.ReactNode }) {
  const phase = useStore((s) => s.phase);
  const init = useStore((s) => s.init);
  const mode = useStore((s) => s.profile?.color_mode);

  useEffect(() => {
    if (phase === "loading") void init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (mode) applyColorMode(mode);
  }, [mode]);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  return (
    <>
      {children}
      <Toasts />
    </>
  );
}

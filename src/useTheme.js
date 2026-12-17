import { useState, useEffect } from "react";
import { supabase } from "./supabaseClient";

export function useTheme(userId, initialTheme) {
  const [dark, setDark] = useState(initialTheme === "dark");

  useEffect(() => {
    setDark(initialTheme === "dark");
  }, [initialTheme]);

  useEffect(() => {
    const root = document.documentElement;
    if (dark) root.classList.add("dark");
    else root.classList.remove("dark");
  }, [dark]);

  async function toggle() {
    const next = !dark;
    setDark(next);
    if (userId) {
      await supabase.from("app_users").update({ theme: next ? "dark" : "light" }).eq("id", userId);
    }
  }

  return { dark, toggle };
}
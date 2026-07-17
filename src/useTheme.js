import { useState, useEffect } from "react";
import { supabase } from "./supabaseClient";

// Theme is stored PER USER in the database (app_users.theme), so a user's
// light/dark choice follows their account across any device.
export function useTheme(userId, initialTheme) {
  const [dark, setDark] = useState(initialTheme === "dark");

  // when we learn the user's saved preference, apply it
  useEffect(() => {
    setDark(initialTheme === "dark");
  }, [initialTheme]);

  // apply to the page whenever it changes
  useEffect(() => {
    const root = document.documentElement;
    if (dark) root.classList.add("dark");
    else root.classList.remove("dark");
  }, [dark]);

  async function toggle() {
    const next = !dark;
    setDark(next); // update UI instantly
    if (userId) {
      // persist to the database so it follows the user everywhere
      await supabase.from("app_users").update({ theme: next ? "dark" : "light" }).eq("id", userId);
    }
  }

  return { dark, toggle };
}
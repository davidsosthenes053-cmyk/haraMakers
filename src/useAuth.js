import { useState, useEffect } from "react";
import { supabase } from "./supabaseClient";

const INACTIVITY_LIMIT_MS = 30 * 60 * 1000; // 30 minutes of no activity = logged out

export function useAuth() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // On load: if last activity was over 30 min ago, log out immediately.
    const last = Number(localStorage.getItem("lastActive"));
    if (last && Date.now() - last > INACTIVITY_LIMIT_MS) {
      supabase.auth.signOut();
      localStorage.removeItem("lastActive");
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session) loadProfile(data.session.user.id);
      else setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) loadProfile(session.user.id);
      else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  // While logged in: track activity, log out after 30 min of none.
  useEffect(() => {
    if (!session) return;

    const stamp = () => localStorage.setItem("lastActive", String(Date.now()));
    stamp(); // mark active now

    let timer;
    function reset() {
      stamp();
      clearTimeout(timer);
      timer = setTimeout(() => {
        supabase.auth.signOut();
        localStorage.removeItem("lastActive");
      }, INACTIVITY_LIMIT_MS);
    }

    // Any of these = activity, restarts the 30-min countdown.
    const events = ["mousedown", "mousemove", "keydown", "scroll", "touchstart", "click"];
    events.forEach((e) => window.addEventListener(e, reset));

    // When tab/app becomes visible again, check if too long passed while away.
    function onVisible() {
      if (document.visibilityState === "visible") {
        const last = Number(localStorage.getItem("lastActive"));
        if (last && Date.now() - last > INACTIVITY_LIMIT_MS) {
          supabase.auth.signOut();
          localStorage.removeItem("lastActive");
        } else {
          reset();
        }
      }
    }
    document.addEventListener("visibilitychange", onVisible);

    reset(); // start countdown

    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [session]);

  async function loadProfile(userId) {
    const { data, error } = await supabase
      .from("app_users")
      .select("*")
      .eq("id", userId)
      .single();
    if (!error) setProfile(data);
    else setProfile(null);
    setLoading(false);
  }

  return { session, profile, loading };
}
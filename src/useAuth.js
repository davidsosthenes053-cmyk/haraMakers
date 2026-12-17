import { useState, useEffect } from "react";
import { supabase } from "./supabaseClient";

const INACTIVITY_LIMIT_MS = 30 * 60 * 1000;

export function useAuth() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const last = Number(localStorage.getItem("lastActive"));
    const staleSession = last && Date.now() - last > INACTIVITY_LIMIT_MS;

    if (staleSession) {
      supabase.auth.signOut();
      localStorage.removeItem("lastActive");
      setSession(null);
      setProfile(null);
      setLoading(false);
    } else {
      supabase.auth.getSession().then(({ data }) => {
        setSession(data.session);
        if (data.session) loadProfile(data.session.user.id);
        else setLoading(false);
      });
    }

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) {
        loadProfile(session.user.id);
        localStorage.setItem("lastActive", String(Date.now()));
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;

    const stamp = () => localStorage.setItem("lastActive", String(Date.now()));
    stamp();

    let timer;
    function reset() {
      stamp();
      clearTimeout(timer);
      timer = setTimeout(() => {
        supabase.auth.signOut();
        localStorage.removeItem("lastActive");
      }, INACTIVITY_LIMIT_MS);
    }

    const events = ["mousedown", "mousemove", "keydown", "scroll", "touchstart", "click"];
    events.forEach((e) => window.addEventListener(e, reset));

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

    reset();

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
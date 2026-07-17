import { useState } from "react";
import { supabase } from "../supabaseClient";

const navItems = [
  { key: "dashboard", label: "Dashboard" },
  { key: "materials", label: "Materials" },
  { key: "production", label: "Production" },
  { key: "finance", label: "Finance" },
  { key: "settings", label: "Settings" },
];

export default function Layout({ profile, current, onNavigate, children }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  function go(key) {
    onNavigate(key);
    setMobileOpen(false);
  }

  return (
    <div className="min-h-screen flex" style={{ backgroundColor: "var(--page-bg)" }}>
      {/* Mobile top bar */}
      <div className="md:hidden fixed top-0 inset-x-0 z-40 h-14 bg-white border-b border-gray-100 flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <img src="/favicon.png" alt="Hara Makers" className="h-7" />
          <span className="font-semibold text-ink">Hara Makers</span>
        </div>
        <button onClick={() => setMobileOpen(true)} className="text-ink p-2" aria-label="Open menu">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>
      </div>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-40 bg-black/40" onClick={() => setMobileOpen(false)} />
      )}

      {/* Sidebar: static on desktop, slide-in on mobile */}
      <aside className={`fixed md:static inset-y-0 left-0 z-50 w-60 bg-white border-r border-gray-100 flex flex-col transform transition-transform md:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center justify-between px-5 py-5 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <img src="/favicon.png" alt="Hara Makers" className="h-8" />
            <span className="font-semibold text-ink">Hara Makers</span>
          </div>
          <button onClick={() => setMobileOpen(false)} className="md:hidden text-ink-faint text-xl leading-none" aria-label="Close menu">×</button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.key}
              onClick={() => go(item.key)}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition ${
                current === item.key ? "bg-brand-light text-brand" : "text-ink-soft hover:bg-gray-50"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="border-t border-gray-100 px-5 py-4">
          <p className="text-sm font-medium text-ink truncate">{profile?.full_name}</p>
          <p className="text-xs text-ink-faint capitalize mb-3">{profile?.role}</p>
          <button onClick={() => supabase.auth.signOut()} className="text-sm text-ink-soft hover:text-brand transition">
            Sign out
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-auto pt-14 md:pt-0">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 md:px-8 py-6 md:py-8">{children}</div>
      </main>
    </div>
  );
}
import { useState } from "react";
import { supabase } from "./supabaseClient";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleLogin() {
    setError("");
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setError("Incorrect email or password.");
    setBusy(false);
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
        <div className="flex flex-col items-center mb-8">
          <img src="/favicon.png" alt="Hara Makers" className="h-14 mb-3" />
          <h1 className="text-lg font-semibold text-gray-800">Hara Makers</h1>
          <p className="text-sm text-gray-400">Management System</p>
        </div>

        <label className="block text-sm font-medium text-gray-600 mb-1">Email</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full mb-4 px-3 py-2 rounded-lg border border-gray-200 focus:border-brand focus:ring-1 focus:ring-brand outline-none"
        />

        <label className="block text-sm font-medium text-gray-600 mb-1">Password</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleLogin()}
          className="w-full mb-6 px-3 py-2 rounded-lg border border-gray-200 focus:border-brand focus:ring-1 focus:ring-brand outline-none"
        />

        {error && <p className="text-sm text-red-500 mb-4">{error}</p>}

        <button
          onClick={handleLogin}
          disabled={busy}
          className="w-full py-2 rounded-lg bg-brand hover:bg-brand-dark text-white font-medium transition disabled:opacity-50"
        >
          {busy ? "Signing in…" : "Sign In"}
        </button>
      </div>
    </div>
  );
}
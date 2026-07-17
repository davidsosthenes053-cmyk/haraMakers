import { useState } from "react";
import { useAuth } from "./useAuth";
import { useTheme } from "./useTheme";
import { ConfirmProvider } from "./components/ConfirmDialog";
import Login from "./login";
import Layout from "./components/Layout";
import AiHelper from "./components/AiHelper";
import Dashboard from "./pages/Admin/Dashboard";
import Materials from "./pages/Admin/Materials";
import Production from "./pages/Admin/Production";
import Finance from "./pages/Admin/Finance";
import Settings from "./pages/Admin/Settings";
export default function App() {
  const { session, profile, loading } = useAuth();
  const theme = useTheme(profile?.id, profile?.theme);
  const [current, setCurrent] = useState("dashboard");

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-ink-faint">Loading…</div>;
  }
  if (!session) return <Login />;
  if (!profile) {
    return <div className="min-h-screen flex items-center justify-center text-ink-faint">Loading your account…</div>;
  }

  return (
    <ConfirmProvider>
      <Layout profile={profile} current={current} onNavigate={setCurrent}>
        {current === "dashboard" && <Dashboard profile={profile} onNavigate={setCurrent} />}
        {current === "materials" && <Materials profile={profile} />}
        {current === "production" && <Production profile={profile} />}
        {current === "finance" && <Finance profile={profile} />}
        {current === "settings" && <Settings profile={profile} theme={theme} />}
        <AiHelper />
      </Layout>
    </ConfirmProvider>
  );
}
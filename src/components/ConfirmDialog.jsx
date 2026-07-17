import { createContext, useContext, useState, useCallback } from "react";
import Button from "./Button";

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);

  const confirm = useCallback((options) => {
    return new Promise((resolve) => {
      setState({
        title: options.title || "Are you sure?",
        message: options.message || "",
        confirmLabel: options.confirmLabel || "Confirm",
        cancelLabel: options.cancelLabel || "Cancel",
        danger: options.danger ?? true,
        resolve,
      });
    });
  }, []);

  function close(result) {
    state?.resolve(result);
    setState(null);
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {state && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" onClick={() => close(false)}>
          <div
            className="w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden"
            style={{ backgroundColor: "var(--surface)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 pt-6 pb-4">
              <h3 className="text-lg font-semibold text-ink mb-2">{state.title}</h3>
              {state.message && <p className="text-sm text-ink-soft leading-relaxed">{state.message}</p>}
            </div>
            <div className="flex gap-2 justify-end px-6 py-4" style={{ backgroundColor: "var(--surface-muted)" }}>
              <Button variant="secondary" onClick={() => close(false)}>{state.cancelLabel}</Button>
              <Button variant={state.danger ? "danger" : "primary"} onClick={() => close(true)}>{state.confirmLabel}</Button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm must be used within ConfirmProvider");
  return ctx;
}
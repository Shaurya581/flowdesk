"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { CircleCheck, X } from "lucide-react";
const ToastContext = createContext<(text: string) => void>(() => {});
export const useToast = () => useContext(ToastContext);
// Lives in the workspace layout so a message survives moving to the next page.
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const show = useCallback(
    (text: string) => setToast({ id: Date.now(), text }),
    [],
  );
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);
  return (
    <ToastContext value={show}>
      {children}
      <div className="toast-region" role="status">
        {toast && (
          <div className="toast" key={toast.id}>
            <CircleCheck size={18} aria-hidden />
            <span>{toast.text}</span>
            <button onClick={() => setToast(null)} aria-label="Dismiss message">
              <X size={16} />
            </button>
          </div>
        )}
      </div>
    </ToastContext>
  );
}

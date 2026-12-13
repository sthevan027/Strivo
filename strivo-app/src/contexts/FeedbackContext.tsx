import { ConfirmDialog, ConfirmOptions } from "@/src/components/ui/ConfirmDialog";
import { Toast } from "@/src/components/ui/Toast";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type FeedbackContextValue = {
  /** Abre a caixa de confirmação e resolve com true se a pessoa confirmar. */
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  /** Mostra um aviso curto por ~1,8 s. */
  toast: (message: string) => void;
};

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

const TOAST_MS = 1800;

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<ConfirmOptions | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const settle = useCallback((ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setDialog(null);
  }, []);

  const confirm = useCallback((options: ConfirmOptions) => {
    // Se já houver uma confirmação aberta, ela é cancelada.
    resolver.current?.(false);
    setDialog(options);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const toast = useCallback((message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToastMsg(message);
    toastTimer.current = setTimeout(() => setToastMsg(null), TOAST_MS);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      resolver.current?.(false);
    },
    [],
  );

  const value = useMemo(() => ({ confirm, toast }), [confirm, toast]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      <ConfirmDialog
        visible={!!dialog}
        title={dialog?.title ?? ""}
        message={dialog?.message}
        confirmLabel={dialog?.confirmLabel ?? ""}
        cancelLabel={dialog?.cancelLabel}
        destructive={dialog?.destructive}
        onConfirm={() => settle(true)}
        onCancel={() => settle(false)}
      />
      <Toast message={toastMsg} />
    </FeedbackContext.Provider>
  );
}

export function useFeedback() {
  const ctx = useContext(FeedbackContext);
  if (!ctx) {
    throw new Error("useFeedback precisa estar dentro de <FeedbackProvider>");
  }
  return ctx;
}

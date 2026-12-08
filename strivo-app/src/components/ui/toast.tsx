import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AccessibilityInfo, Animated, View } from "react-native";
import { AppText } from "./text";

type ShowToast = (message: string) => void;

const ToastContext = createContext<ShowToast | null>(null);

const DURATION_MS = 1800;

/** Aviso curto e centralizado acima da barra inferior, como no design. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState("");
  const opacity = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback<ShowToast>(
    (msg) => {
      if (timer.current) clearTimeout(timer.current);
      setMessage(msg);
      AccessibilityInfo.announceForAccessibility(msg);
      Animated.timing(opacity, {
        toValue: 1,
        duration: 160,
        useNativeDriver: true,
      }).start();
      timer.current = setTimeout(() => {
        Animated.timing(opacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }).start(({ finished }) => finished && setMessage(""));
      }, DURATION_MS);
    },
    [opacity],
  );

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return (
    <ToastContext.Provider value={show}>
      {children}
      {message !== "" && (
        <View
          pointerEvents="none"
          className="absolute bottom-[100px] left-0 right-0 z-50 items-center px-6"
        >
          <Animated.View
            className="rounded-xl bg-fg px-[18px] py-[11px]"
            style={{
              opacity,
              shadowColor: "#000",
              shadowOpacity: 0.5,
              shadowRadius: 12,
              shadowOffset: { width: 0, height: 8 },
              elevation: 8,
            }}
          >
            <AppText weight="semibold" className="text-[13px] text-canvas">
              {message}
            </AppText>
          </Animated.View>
        </View>
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ShowToast {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast deve ser usado dentro de <ToastProvider>");
  return ctx;
}

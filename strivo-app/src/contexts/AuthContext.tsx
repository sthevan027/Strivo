import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { toAuthError } from "../lib/auth-errors";
import { supabase } from "../lib/supabase";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  username?: string | null;
  avatar?: string | null;
  bio?: string | null;
  phone?: string | null;
}

interface RegisterData {
  name: string;
  email: string;
  password: string;
  username?: string;
  phone?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login(email: string, password: string): Promise<void>;
  /** Retorna `needsConfirmation: true` quando o Supabase exige confirmar o e-mail. */
  register(data: RegisterData): Promise<{ needsConfirmation: boolean }>;
  /** Envia o código de recuperação de senha para o e-mail. */
  sendPasswordReset(email: string): Promise<void>;
  /** Valida o código recebido; em caso de sucesso abre uma sessão de recuperação. */
  verifyRecoveryCode(email: string, code: string): Promise<void>;
  updatePassword(password: string): Promise<void>;
  logout(): Promise<void>;
  refreshUser(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchProfile(userId: string): Promise<AuthUser | null> {
  const { data: { session } } = await supabase.auth.getSession();
  const email = session?.user.email ?? "";
  const { data } = await supabase
    .from("user_profile")
    .select("id, name, username, avatar, bio, phone")
    .eq("id", userId)
    .single();
  if (!data) return null;
  return { ...data, email };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadUser = useCallback(async (userId: string) => {
    const profile = await fetchProfile(userId);
    setUser(profile);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        loadUser(session.user.id);
      } else {
        setIsLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (session?.user) {
          loadUser(session.user.id);
        } else {
          setUser(null);
          setIsLoading(false);
        }
      }
    );

    return () => subscription.unsubscribe();
  }, [loadUser]);

  const login = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw toAuthError(error);
    if (data.user) await loadUser(data.user.id);
  }, [loadUser]);

  const register = useCallback(async (data: RegisterData) => {
    const { data: authData, error } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        data: { name: data.name, username: data.username ?? null },
      },
    });
    if (error) throw toAuthError(error);
    // Sem sessão = o projeto exige confirmação de e-mail antes do primeiro login.
    if (!authData.session) return { needsConfirmation: true };
    if (authData.user) {
      if (data.phone) {
        await supabase
          .from("user_profile")
          .update({ phone: data.phone })
          .eq("id", authData.user.id);
      }
      await loadUser(authData.user.id);
    }
    return { needsConfirmation: false };
  }, [loadUser]);

  const sendPasswordReset = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) throw toAuthError(error);
  }, []);

  const verifyRecoveryCode = useCallback(
    async (email: string, code: string) => {
      const { error } = await supabase.auth.verifyOtp({
        email,
        token: code,
        type: "recovery",
      });
      if (error) throw toAuthError(error);
    },
    [],
  );

  const updatePassword = useCallback(async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw toAuthError(error);
  }, []);

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) await loadUser(session.user.id);
  }, [loadUser]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        register,
        sendPasswordReset,
        verifyRecoveryCode,
        updatePassword,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro de <AuthProvider>");
  return ctx;
}

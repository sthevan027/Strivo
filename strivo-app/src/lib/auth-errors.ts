import type { AuthError } from "@supabase/supabase-js";

/**
 * Converte erros do Supabase Auth em mensagens curtas em português.
 * Códigos: https://supabase.com/docs/guides/auth/debugging/error-codes
 */
const MESSAGES: Record<string, string> = {
  invalid_credentials: "E-mail ou senha incorretos.",
  email_not_confirmed: "Confirme seu e-mail antes de entrar.",
  user_already_exists: "Já existe uma conta com esse e-mail.",
  email_exists: "Já existe uma conta com esse e-mail.",
  weak_password: "Senha fraca. Use 8 ou mais caracteres, com números e letras.",
  same_password: "A nova senha precisa ser diferente da atual.",
  otp_expired: "Código inválido ou expirado. Peça um novo.",
  over_email_send_rate_limit: "Muitas tentativas. Aguarde um pouco e tente de novo.",
  over_request_rate_limit: "Muitas tentativas. Aguarde um pouco e tente de novo.",
  validation_failed: "Confira os dados informados.",
};

export function toAuthError(error: AuthError): Error {
  const code = error.code ?? "";
  if (MESSAGES[code]) return new Error(MESSAGES[code]);

  // Violação do índice único de username vinda do trigger handle_new_user.
  if (/database error saving new user/i.test(error.message)) {
    return new Error("Esse nome de usuário já está em uso.");
  }
  if (error.status === 0 || /network|fetch/i.test(error.message)) {
    return new Error("Sem conexão. Verifique sua internet.");
  }
  return new Error("Algo deu errado. Tente novamente.");
}

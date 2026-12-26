export const DISPLAY_NAME_MAX = 50;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

export type PasswordStrength = {
  score: 0 | 1 | 2 | 3;
  label: "未入力" | "弱い" | "普通" | "強い";
  checks: {
    length: boolean;
    letter: boolean;
    number: boolean;
    bonus: boolean;
  };
};

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function sanitizeDisplayName(value: unknown): string {
  if (typeof value !== "string") return "";
  if (CONTROL_CHARS.test(value)) return "";
  const text = value.trim();
  if (!text || text.length > DISPLAY_NAME_MAX) return "";
  return text;
}

export function validateEmail(value: unknown): string | null {
  if (typeof value !== "string") return "メールアドレスを入力してください。";
  const email = value.trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_PATTERN.test(email))
    return "有効なメールアドレス形式で入力してください。";
  return null;
}

export function evaluatePassword(password: string): PasswordStrength {
  const length =
    password.length >= PASSWORD_MIN && password.length <= PASSWORD_MAX;
  const letter = /[A-Za-z]/.test(password);
  const number = /\d/.test(password);
  const bonus =
    password.length >= 12 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[^A-Za-z0-9]/.test(password);

  if (!password) {
    return {
      score: 0,
      label: "未入力",
      checks: { length, letter, number, bonus },
    };
  }
  if (!length || !letter || !number) {
    return {
      score: 1,
      label: "弱い",
      checks: { length, letter, number, bonus },
    };
  }
  if (bonus || (password.length >= 12 && /[^A-Za-z0-9]/.test(password))) {
    return {
      score: 3,
      label: "強い",
      checks: { length, letter, number, bonus },
    };
  }
  return {
    score: 2,
    label: "普通",
    checks: { length, letter, number, bonus },
  };
}

export function validatePassword(
  password: string,
  confirm?: string,
): string | null {
  if (password.length < PASSWORD_MIN)
    return `パスワードは${PASSWORD_MIN}文字以上で入力してください。`;
  if (password.length > PASSWORD_MAX)
    return `パスワードは${PASSWORD_MAX}文字以内で入力してください。`;
  if (password.trim() !== password || !password.trim())
    return "パスワードの前後に空白は使用できません。";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password))
    return "パスワードには英字と数字をそれぞれ1文字以上含めてください。";
  if (confirm !== undefined && password !== confirm)
    return "確認用パスワードが一致しません。";
  return null;
}

export type AuthAction =
  | "login"
  | "signup"
  | "reset"
  | "update_password"
  | "resend";

export function mapAuthError(
  action: AuthAction,
  error: { message?: string; status?: number } | null | undefined,
): string {
  if (!error) return "";
  const msg = (error.message || "").toLowerCase();

  if (error.status === 429 || msg.includes("rate limit") || msg.includes("too many"))
    return "リクエストが集中しています。しばらく待ってから再度お試しください。";

  if (action === "login") {
    if (msg.includes("banned"))
      return "このアカウントは管理者の承認待ち（または利用停止中）です。承認されるまでしばらくお待ちください。";
    if (msg.includes("email not confirmed"))
      return "メールアドレスの確認が完了していません。受信トレイの確認メールをご確認ください。";
    return "メールアドレスまたはパスワードが正しくありません。";
  }

  if (action === "signup") {
    if (msg.includes("weak") || msg.includes("password"))
      return "より安全なパスワードを設定してください。";
    if (msg.includes("invalid") && msg.includes("email"))
      return "有効なメールアドレス形式で入力してください。";
    // Avoid user enumeration when an address is already registered.
    if (msg.includes("already registered") || msg.includes("already exists"))
      return "受付を完了しました。確認メールが届かない場合はログインまたはパスワード再設定をお試しください。";
    return "登録処理に失敗しました。入力内容を確認して再度お試しください。";
  }

  if (action === "reset") {
    // Always return a generic message to prevent account enumeration.
    return "入力されたメールアドレス宛に再設定手順を送信しました（登録済みの場合）。";
  }

  if (action === "update_password") {
    if (msg.includes("same password") || msg.includes("different"))
      return "現在とは異なる新しいパスワードを設定してください。";
    if (msg.includes("session") || msg.includes("auth"))
      return "認証セッションの有効期限が切れました。再ログインしてお試しください。";
    return "パスワードを更新できませんでした。入力内容をご確認ください。";
  }

  if (action === "resend") {
    return "確認メールを再送しました。数分待っても届かない場合は迷惑メールフォルダをご確認ください。";
  }

  return "認証処理に失敗しました。時間をおいて再度お試しください。";
}

"use client";
import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Eye, EyeOff, ShieldCheck, Trash2 } from "lucide-react";
import {
  evaluatePassword,
  mapAuthError,
  PASSWORD_MAX,
  PASSWORD_MIN,
  validatePassword,
} from "../lib/auth-validation";

export function AccountSecurity({
  db,
  email,
  token,
  onSignedOut,
}: {
  db: SupabaseClient;
  email: string;
  token: string;
  onSignedOut: () => void;
}) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState("");

  const [deleteText, setDeleteText] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteMsg, setDeleteMsg] = useState("");

  const strength = evaluatePassword(newPassword);

  async function handlePasswordChange(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pwBusy) return;
    const validationError = validatePassword(newPassword, confirmPassword);
    if (validationError) {
      setPwMsg(validationError);
      return;
    }
    setPwBusy(true);
    setPwMsg("");
    try {
      const { error } = await db.auth.updateUser({ password: newPassword });
      if (error) {
        setPwMsg(mapAuthError("update_password", error));
      } else {
        setNewPassword("");
        setConfirmPassword("");
        setPwMsg("パスワードを更新しました。");
      }
    } finally {
      setPwBusy(false);
    }
  }

  async function handleDeleteAccount(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (deleteBusy) return;
    if (deleteText.trim() !== "DELETE") {
      setDeleteMsg("確認のため DELETE と正確に入力してください。");
      return;
    }
    setDeleteBusy(true);
    setDeleteMsg("");
    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify({ confirm: "DELETE" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteMsg(data.message || "アカウント削除に失敗しました。");
        return;
      }
      await db.auth.signOut().catch(() => null);
      onSignedOut();
    } catch {
      setDeleteMsg("通信エラーが発生しました。時間をおいて再度お試しください。");
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <article style={{ marginTop: 16 }}>
      <h3>
        <ShieldCheck size={18} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
        アカウント・セキュリティ
      </h3>
      {email && (
        <p>
          登録メールアドレス: <code>{email}</code>
        </p>
      )}

      <form onSubmit={handlePasswordChange} style={{ marginTop: 12 }}>
        <label htmlFor="settings-new-pw">新しいパスワード（英字・数字を含む8文字以上）</label>
        <div className="pw-field">
          <input
            id="settings-new-pw"
            type={showPw ? "text" : "password"}
            autoComplete="new-password"
            minLength={PASSWORD_MIN}
            maxLength={PASSWORD_MAX}
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="新しいパスワード"
          />
          <button
            type="button"
            className="ghost"
            aria-label={showPw ? "パスワードを隠す" : "パスワードを表示"}
            onClick={() => setShowPw((v) => !v)}
          >
            {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        {newPassword && (
          <div className="strength" data-score={strength.score}>
            <progress max={3} value={strength.score} />
            <small>強度: {strength.label}</small>
          </div>
        )}
        <label htmlFor="settings-confirm-pw">新しいパスワード（確認）</label>
        <input
          id="settings-confirm-pw"
          type={showPw ? "text" : "password"}
          autoComplete="new-password"
          minLength={PASSWORD_MIN}
          maxLength={PASSWORD_MAX}
          required
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="もう一度入力"
        />
        <button className="primary" disabled={pwBusy}>
          {pwBusy ? "更新中..." : "パスワードを変更"}
        </button>
        {pwMsg && <p role="status">{pwMsg}</p>}
      </form>

      <details style={{ marginTop: 20 }}>
        <summary className="error">アカウント削除（退会）</summary>
        <form onSubmit={handleDeleteAccount} style={{ marginTop: 12 }}>
          <p>
            アカウントを削除すると、学習進捗・獲得XP・クラウドバックアップは復元できなくなります。続行する場合は下の入力欄に{" "}
            <code>DELETE</code> と入力してください。
          </p>
          <input
            aria-label="アカウント削除確認"
            placeholder="DELETE"
            value={deleteText}
            onChange={(e) => setDeleteText(e.target.value)}
          />
          <button className="danger" disabled={deleteBusy}>
            <Trash2 size={16} />
            {deleteBusy ? "削除中..." : "アカウントを完全に削除"}
          </button>
          {deleteMsg && <p role="status">{deleteMsg}</p>}
        </form>
      </details>
    </article>
  );
}

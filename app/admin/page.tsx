"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Monitor,
  RefreshCw,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { db } from "../labs/client";
import { PASSWORD_MAX, PASSWORD_MIN } from "../../lib/auth-validation";

type AdminUser = {
  id: string;
  email: string;
  displayName: string;
  role: "student" | "instructor" | "admin";
  emailConfirmed: boolean;
  createdAt: string;
  lastSignInAt: string | null;
  cleared: number;
  xp: number;
};

type AuditLog = {
  id: string;
  actor: string | null;
  subject: string;
  action: string;
  created_at: string;
};

type AdminData = {
  me: string;
  summary: {
    totalUsers: number;
    admins: number;
    instructors: number;
    students: number;
    totalAwards: number;
    materials: number;
  };
  users: AdminUser[];
  logs: AuditLog[];
};

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");

  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"student" | "instructor" | "admin">(
    "student",
  );

  const getToken = useCallback(async () => {
    const session = (await db?.auth.getSession())?.data.session;
    return session?.access_token || "";
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const token = await getToken();
      if (!token) {
        setError("認証セッションが見つかりません。再ログインしてください。");
        return;
      }
      const res = await fetch("/api/admin", {
        headers: { Authorization: "Bearer " + token },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.message || "管理者データの取得に失敗しました。");
        setData(null);
        return;
      }
      setData(json as AdminData);
    } catch {
      setError("通信エラーが発生しました。");
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void load();
  }, [load]);

  async function mutate(payload: object, successMessage: string) {
    if (busy) return;
    setBusy(true);
    setStatus("");
    try {
      const token = await getToken();
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus(json.message || "操作に失敗しました。");
        return false;
      }
      setStatus(successMessage);
      await load();
      return true;
    } catch {
      setStatus("通信エラーが発生しました。");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateUser(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const ok = await mutate(
      {
        action: "create_user",
        email: newEmail,
        displayName: newName,
        password: newPassword,
        role: newRole,
      },
      "ユーザーを作成しました。",
    );
    if (ok) {
      setNewEmail("");
      setNewName("");
      setNewPassword("");
      setNewRole("student");
    }
  }

  const filtered = (data?.users || []).filter((u) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      u.email.toLowerCase().includes(q) ||
      u.displayName.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q) ||
      u.id.toLowerCase().includes(q)
    );
  });

  return (
    <main style={{ maxWidth: 1160, margin: "0 auto", padding: "28px 20px 64px" }}>
      <div className="row wrap" style={{ marginBottom: 16 }}>
        <Link href="/">
          <ArrowLeft size={16} style={{ verticalAlign: "text-bottom" }} /> ホームへ戻る
        </Link>
        <div className="push row wrap">
          <Link href="/admin/labs">
            <Monitor size={15} style={{ verticalAlign: "text-bottom" }} /> 仮想ラボ教材管理
          </Link>
          <Link href="/tools">Tools Lab</Link>
          <Link href="/v2">Academy V2</Link>
          <button type="button" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={15} />
            更新
          </button>
        </div>
      </div>

      <div className="tag">ADMIN CONSOLE</div>
      <h1>
        <Shield size={24} style={{ verticalAlign: "text-bottom", marginRight: 8 }} />
        管理者ダッシュボード
      </h1>

      {loading && <p role="status">管理データを読み込んでいます…</p>}
      {error && (
        <article>
          <p className="error" role="alert">
            {error}
          </p>
        </article>
      )}
      {status && <p role="status">{status}</p>}

      {data && (
        <>
          <div className="grid" style={{ marginBottom: 20 }}>
            <article>
              <small>総ユーザー数</small>
              <h2>{data.summary.totalUsers}</h2>
              <small>
                Admin {data.summary.admins} / Instructor {data.summary.instructors} / Student{" "}
                {data.summary.students}
              </small>
            </article>
            <article>
              <small>総クリア件数（Awards）</small>
              <h2>{data.summary.totalAwards}</h2>
            </article>
            <article>
              <small>登録済み補足教材</small>
              <h2>{data.summary.materials}</h2>
            </article>
          </div>

          <article style={{ marginBottom: 20 }}>
            <h3>
              <UserPlus size={18} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
              ユーザー・管理者の新規作成
            </h3>
            <form onSubmit={handleCreateUser}>
              <div className="grid">
                <div>
                  <label htmlFor="admin-create-email">メールアドレス</label>
                  <input
                    id="admin-create-email"
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="user@example.com"
                    style={{ width: "100%" }}
                  />
                </div>
                <div>
                  <label htmlFor="admin-create-name">表示名</label>
                  <input
                    id="admin-create-name"
                    required
                    maxLength={50}
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="表示名"
                    style={{ width: "100%" }}
                  />
                </div>
                <div>
                  <label htmlFor="admin-create-pw">
                    初期パスワード（英字・数字含む{PASSWORD_MIN}文字以上）
                  </label>
                  <input
                    id="admin-create-pw"
                    type="password"
                    required
                    minLength={PASSWORD_MIN}
                    maxLength={PASSWORD_MAX}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="初期パスワード"
                    style={{ width: "100%" }}
                  />
                </div>
                <div>
                  <label htmlFor="admin-create-role">ロール</label>
                  <select
                    id="admin-create-role"
                    value={newRole}
                    onChange={(e) =>
                      setNewRole(
                        e.target.value as "student" | "instructor" | "admin",
                      )
                    }
                    style={{ width: "100%" }}
                  >
                    <option value="student">student（受講者）</option>
                    <option value="instructor">instructor（講師）</option>
                    <option value="admin">admin（管理者）</option>
                  </select>
                </div>
              </div>
              <div>
                <button className="primary" disabled={busy}>
                  アカウントを作成
                </button>
              </div>
            </form>
          </article>

          <article style={{ marginBottom: 20 }}>
            <div className="row wrap" style={{ marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>
                <Users size={18} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
                ユーザー一覧（{filtered.length}件）
              </h3>
              <input
                className="push"
                placeholder="メール・表示名・ロールで検索"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--line)", textAlign: "left" }}>
                    <th style={{ padding: "8px 6px" }}>メール / 表示名</th>
                    <th style={{ padding: "8px 6px" }}>ロール</th>
                    <th style={{ padding: "8px 6px" }}>認証</th>
                    <th style={{ padding: "8px 6px" }}>クリア / XP</th>
                    <th style={{ padding: "8px 6px" }}>最終ログイン</th>
                    <th style={{ padding: "8px 6px" }}>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((u) => {
                    const isMe = u.id === data.me;
                    return (
                      <tr
                        key={u.id}
                        style={{ borderBottom: "1px solid #18293f" }}
                      >
                        <td style={{ padding: "10px 6px" }}>
                          <div>
                            <strong>{u.email || "(メールなし)"}</strong>
                            {isMe && <small> （自分）</small>}
                          </div>
                          <small>
                            {u.displayName || "未設定"} ・ <code>{u.id.slice(0, 8)}</code>
                          </small>
                        </td>
                        <td style={{ padding: "10px 6px" }}>
                          <select
                            aria-label={`${u.email} のロール`}
                            value={u.role}
                            disabled={busy || isMe}
                            onChange={(e) =>
                              void mutate(
                                {
                                  action: "set_role",
                                  targetId: u.id,
                                  role: e.target.value,
                                },
                                `${u.email} のロールを変更しました。`,
                              )
                            }
                          >
                            <option value="student">student</option>
                            <option value="instructor">instructor</option>
                            <option value="admin">admin</option>
                          </select>
                        </td>
                        <td style={{ padding: "10px 6px" }}>
                          {u.emailConfirmed ? "確認済" : "未確認"}
                        </td>
                        <td style={{ padding: "10px 6px" }}>
                          {u.cleared} 件 / {u.xp} XP
                        </td>
                        <td style={{ padding: "10px 6px" }}>
                          {u.lastSignInAt
                            ? new Date(u.lastSignInAt).toLocaleString()
                            : "—"}
                        </td>
                        <td style={{ padding: "10px 6px" }}>
                          <button
                            type="button"
                            className="danger"
                            disabled={busy || isMe}
                            onClick={() => {
                              if (
                                window.confirm(
                                  `${u.email || u.id} を完全に削除しますか？この操作は元に戻せません。`,
                                )
                              ) {
                                void mutate(
                                  { action: "delete_user", targetId: u.id },
                                  `${u.email || u.id} を削除しました。`,
                                );
                              }
                            }}
                          >
                            <Trash2 size={14} />
                            削除
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </article>

          <article>
            <h3>監査ログ（最新50件）</h3>
            {data.logs.length === 0 ? (
              <p>記録はまだありません。</p>
            ) : (
              <div style={{ maxHeight: 300, overflow: "auto" }}>
                {data.logs.map((l) => (
                  <pre key={l.id} style={{ margin: "4px 0", fontSize: 12 }}>
                    {new Date(l.created_at).toLocaleString()} | actor:{" "}
                    {l.actor ? l.actor.slice(0, 8) : "system"} | {l.action} | subject:{" "}
                    {l.subject.slice(0, 8)}
                  </pre>
                ))}
              </div>
            )}
          </article>
        </>
      )}
    </main>
  );
}

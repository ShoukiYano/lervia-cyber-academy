"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle,
  ClipboardCheck,
  Download,
  KeyRound,
  LogOut,
  Monitor,
  RefreshCw,
  Shield,
  Trash2,
  UserPlus,
  Users,
  XCircle,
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

type LoginSession = {
  id: string;
  user_id: string;
  ip: string;
  device_label: string;
  created_at: string;
  last_seen_at: string;
  revoked_at: string | null;
};

type WeakChapter = {
  chapter: number;
  title: string;
  lessonCount: number;
  completionRate: number;
  clearedSlots: number;
  totalSlots: number;
};

type Assignment = {
  id: string;
  target_user: string | null;
  cohort: string;
  lesson_id: number;
  title: string;
  due_at: string | null;
  created_at: string;
};

type SsoProvider = {
  id: string;
  name: string;
  protocol: "SAML" | "OIDC";
  domain: string;
  issuer_url: string;
  client_id: string;
  metadata_url: string;
  enabled: boolean;
  updated_at: string;
};

type SecurityAlert = {
  id: string;
  user_id: string | null;
  kind: "FLAG_REUSE" | "BRUTE_FORCE" | "SPEED_ANOMALY" | "RATE_LIMIT";
  severity: "low" | "medium" | "high";
  detail: string;
  evidence: Record<string, unknown>;
  status: "open" | "reviewed" | "dismissed" | "actioned";
  created_at: string;
  resolved_at: string | null;
  resolution_note: string;
};

type RegistrationRequest = {
  id: string;
  user_id: string | null;
  email: string;
  display_name: string;
  note: string;
  status: "pending" | "approved" | "rejected";
  requested_ip: string;
  created_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string;
};

type AdminData = {
  me: string;
  migrationReady: boolean;
  approvalMigrationReady: boolean;
  summary: {
    totalUsers: number;
    admins: number;
    instructors: number;
    students: number;
    totalAwards: number;
    materials: number;
    openAlerts: number;
    pendingRequests: number;
  };
  users: AdminUser[];
  logs: AuditLog[];
  sessions: LoginSession[];
  weakChapters: WeakChapter[];
  assignments: Assignment[];
  ssoProviders: SsoProvider[];
  alerts: SecurityAlert[];
  registrationRequests: RegistrationRequest[];
  lessons: { id: number; label: string }[];
};

type Tab = "requests" | "users" | "sessions" | "enterprise" | "security";

const REQUEST_STATUS_LABEL: Record<RegistrationRequest["status"], string> = {
  pending: "承認待ち",
  approved: "OK（承認済）",
  rejected: "NO（却下）",
};

const ALERT_KIND_LABEL: Record<SecurityAlert["kind"], string> = {
  FLAG_REUSE: "FLAG使い回し",
  BRUTE_FORCE: "総当たり試行",
  SPEED_ANOMALY: "異常短時間クリア",
  RATE_LIMIT: "過剰リクエスト",
};

const ALERT_STATUS_LABEL: Record<SecurityAlert["status"], string> = {
  open: "未対応",
  reviewed: "確認済",
  dismissed: "誤検知/却下",
  actioned: "対処済",
};

export default function AdminDashboardPage() {
  const [tab, setTab] = useState<Tab>("requests");
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");

  // Registration request filters & per-row state
  const [requestFilter, setRequestFilter] = useState<
    "pending" | "all" | "approved" | "rejected"
  >("pending");
  const [requestRoles, setRequestRoles] = useState<
    Record<string, "student" | "instructor" | "admin">
  >({});
  const [requestNotes, setRequestNotes] = useState<Record<string, string>>({});

  // Create user form
  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"student" | "instructor" | "admin">(
    "student",
  );

  // Assignment form
  const [assignCohort, setAssignCohort] = useState("全体");
  const [assignUser, setAssignUser] = useState("");
  const [assignLesson, setAssignLesson] = useState(0);
  const [assignDue, setAssignDue] = useState("");

  // SSO form
  const [ssoName, setSsoName] = useState("");
  const [ssoProtocol, setSsoProtocol] = useState<"SAML" | "OIDC">("SAML");
  const [ssoDomain, setSsoDomain] = useState("");
  const [ssoIssuer, setSsoIssuer] = useState("");
  const [ssoClientId, setSsoClientId] = useState("");
  const [ssoMetadata, setSsoMetadata] = useState("");
  const [ssoEnabled, setSsoEnabled] = useState(true);

  // Alert moderation filter & notes
  const [alertFilter, setAlertFilter] = useState<
    "all" | "open" | "reviewed" | "dismissed" | "actioned"
  >("all");
  const [alertNotes, setAlertNotes] = useState<Record<string, string>>({});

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
    if (busy) return false;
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

  async function downloadCsv() {
    setStatus("");
    try {
      const token = await getToken();
      const res = await fetch("/api/admin?format=csv", {
        headers: { Authorization: "Bearer " + token },
      });
      if (!res.ok) {
        setStatus("CSV の出力に失敗しました。");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `academy-progress-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setStatus("進捗 CSV をダウンロードしました。");
    } catch {
      setStatus("CSV 出力中に通信エラーが発生しました。");
    }
  }

  const userEmailById = (id: string | null) => {
    if (!id) return "—";
    const found = data?.users.find((u) => u.id === id);
    return found ? `${found.email || found.displayName} (${id.slice(0, 8)})` : id.slice(0, 8);
  };

  const filteredUsers = (data?.users || []).filter((u) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      u.email.toLowerCase().includes(q) ||
      u.displayName.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q) ||
      u.id.toLowerCase().includes(q)
    );
  });

  const filteredAlerts = (data?.alerts || []).filter(
    (a) => alertFilter === "all" || a.status === alertFilter,
  );

  const filteredRequests = (data?.registrationRequests || []).filter(
    (r) => requestFilter === "all" || r.status === requestFilter,
  );

  return (
    <main style={{ maxWidth: 1180, margin: "0 auto", padding: "28px 20px 64px" }}>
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

      <div className="tag">ADMIN & ENTERPRISE CONSOLE</div>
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
          {!data.approvalMigrationReady && (
            <article style={{ marginBottom: 16, borderColor: "#ffb020" }}>
              <strong>SQL 013 未適用のお知らせ</strong>
              <p style={{ margin: "6px 0 0" }}>
                新規登録の承認申請機能を利用するには、Supabase SQL Editor で{" "}
                <code>supabase/migrations/013_registration_approval.sql</code> を適用してください。
              </p>
            </article>
          )}

          {!data.migrationReady && (
            <article style={{ marginBottom: 16, borderColor: "#ffb020" }}>
              <strong>SQL 012 未適用のお知らせ</strong>
              <p style={{ margin: "6px 0 0" }}>
                セッション管理・課題アサイン・SSO設定・不正検知アラートの永続化には、Supabase SQL Editor で{" "}
                <code>supabase/migrations/012_admin_governance.sql</code> を適用してください。
              </p>
            </article>
          )}

          <div className="grid" style={{ marginBottom: 20 }}>
            <article
              style={{
                borderColor:
                  data.summary.pendingRequests > 0 ? "#41dfff" : undefined,
                cursor: "pointer",
              }}
              onClick={() => setTab("requests")}
            >
              <small>承認待ちの登録申請</small>
              <h2
                style={{
                  color:
                    data.summary.pendingRequests > 0 ? "#41dfff" : undefined,
                }}
              >
                {data.summary.pendingRequests}
              </h2>
              <small>クリックして OK / NO を審査</small>
            </article>
            <article>
              <small>承認済みユーザー数</small>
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
              <small>未対応の不正検知アラート</small>
              <h2 className={data.summary.openAlerts > 0 ? "error" : ""}>
                {data.summary.openAlerts}
              </h2>
            </article>
          </div>

          <nav className="row wrap" style={{ borderRadius: 10, marginBottom: 20 }}>
            <button
              type="button"
              className={tab === "requests" ? "active" : "ghost"}
              onClick={() => setTab("requests")}
            >
              <ClipboardCheck size={16} />
              登録申請
              {data.summary.pendingRequests > 0
                ? ` (${data.summary.pendingRequests})`
                : ""}
            </button>
            <button
              type="button"
              className={tab === "users" ? "active" : "ghost"}
              onClick={() => setTab("users")}
            >
              <Users size={16} />
              ユーザー管理
            </button>
            <button
              type="button"
              className={tab === "sessions" ? "active" : "ghost"}
              onClick={() => setTab("sessions")}
            >
              <KeyRound size={16} />
              ログイン・セッション管理
            </button>
            <button
              type="button"
              className={tab === "enterprise" ? "active" : "ghost"}
              onClick={() => setTab("enterprise")}
            >
              <Building2 size={16} />
              法人・教育機関ダッシュボード
            </button>
            <button
              type="button"
              className={tab === "security" ? "active" : "ghost"}
              onClick={() => setTab("security")}
            >
              <AlertTriangle size={16} />
              不正検知・監査ログ
              {data.summary.openAlerts > 0 ? ` (${data.summary.openAlerts})` : ""}
            </button>
          </nav>

          {tab === "requests" && (
            <article>
              <div className="row wrap" style={{ marginBottom: 14 }}>
                <h3 style={{ margin: 0 }}>
                  <ClipboardCheck
                    size={18}
                    style={{ verticalAlign: "text-bottom", marginRight: 6 }}
                  />
                  新規登録申請の承認管理（{filteredRequests.length}件）
                </h3>
                <div className="push row wrap">
                  {(["pending", "all", "approved", "rejected"] as const).map(
                    (f) => (
                      <button
                        key={f}
                        type="button"
                        className={requestFilter === f ? "active" : "ghost"}
                        onClick={() => setRequestFilter(f)}
                      >
                        {f === "all"
                          ? "すべて"
                          : REQUEST_STATUS_LABEL[f]}
                      </button>
                    ),
                  )}
                </div>
              </div>

              <p style={{ marginTop: 0 }}>
                ユーザーからの新規登録申請を確認し、<strong>OK（承認）</strong> または{" "}
                <strong>NO（却下）</strong> を選択してください。承認するとアカウントが有効化され、申請者が設定したパスワードでログインできるようになります。
              </p>

              {filteredRequests.length === 0 ? (
                <p>
                  {requestFilter === "pending"
                    ? "現在、承認待ちの新規登録申請はありません。"
                    : "該当する登録申請はありません。"}
                </p>
              ) : (
                filteredRequests.map((r) => {
                  const selectedRole = requestRoles[r.id] || "student";
                  const noteValue = requestNotes[r.id] ?? r.review_note ?? "";
                  const borderColor =
                    r.status === "pending"
                      ? "#41dfff"
                      : r.status === "approved"
                        ? "#39e5ac"
                        : "#ff6684";
                  return (
                    <div
                      key={r.id}
                      style={{
                        border: "1px solid var(--line)",
                        borderLeft: `4px solid ${borderColor}`,
                        borderRadius: 10,
                        padding: 14,
                        marginBottom: 12,
                      }}
                    >
                      <div className="row wrap">
                        <strong>{r.display_name}</strong>
                        <span>{r.email}</span>
                        <code>{REQUEST_STATUS_LABEL[r.status]}</code>
                        <small className="push">
                          申請日時: {new Date(r.created_at).toLocaleString()}
                        </small>
                      </div>
                      {r.note && (
                        <p style={{ margin: "6px 0 4px" }}>
                          申請メモ: {r.note}
                        </p>
                      )}
                      <small>申請元 IP: {r.requested_ip}</small>

                      {r.status === "pending" ? (
                        <div className="row wrap" style={{ marginTop: 10 }}>
                          <select
                            aria-label={`${r.email} に付与するロール`}
                            value={selectedRole}
                            disabled={busy}
                            onChange={(e) =>
                              setRequestRoles((prev) => ({
                                ...prev,
                                [r.id]: e.target.value as
                                  | "student"
                                  | "instructor"
                                  | "admin",
                              }))
                            }
                          >
                            <option value="student">student（受講者）</option>
                            <option value="instructor">instructor（講師）</option>
                            <option value="admin">admin（管理者）</option>
                          </select>
                          <input
                            placeholder="管理者メモ（任意）"
                            maxLength={300}
                            value={noteValue}
                            onChange={(e) =>
                              setRequestNotes((prev) => ({
                                ...prev,
                                [r.id]: e.target.value,
                              }))
                            }
                            style={{ flex: 1, minWidth: 180 }}
                          />
                          <button
                            type="button"
                            className="primary"
                            disabled={busy}
                            onClick={() =>
                              void mutate(
                                {
                                  action: "approve_registration",
                                  requestId: r.id,
                                  role: selectedRole,
                                  note: noteValue,
                                },
                                `${r.email} の登録申請を承認（OK）しました。`,
                              )
                            }
                          >
                            <CheckCircle size={15} />
                            OK（承認）
                          </button>
                          <button
                            type="button"
                            className="danger"
                            disabled={busy}
                            onClick={() => {
                              if (
                                !confirm(
                                  `${r.display_name} (${r.email}) の登録申請を却下（NO）しますか？`,
                                )
                              )
                                return;
                              void mutate(
                                {
                                  action: "reject_registration",
                                  requestId: r.id,
                                  note: noteValue,
                                },
                                `${r.email} の登録申請を却下（NO）しました。`,
                              );
                            }}
                          >
                            <XCircle size={15} />
                            NO（却下）
                          </button>
                        </div>
                      ) : (
                        <div style={{ marginTop: 8 }}>
                          <small>
                            審査日時:{" "}
                            {r.reviewed_at
                              ? new Date(r.reviewed_at).toLocaleString()
                              : "—"}{" "}
                            / 審査者: {userEmailById(r.reviewed_by)}
                            {r.review_note ? ` / メモ: ${r.review_note}` : ""}
                          </small>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </article>
          )}

          {tab === "users" && (
            <>
              <article style={{ marginBottom: 20 }}>
                <h3>
                  <UserPlus size={18} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
                  ユーザー・管理者の新規作成
                </h3>
                <form
                  onSubmit={async (e) => {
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
                  }}
                >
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

              <article>
                <div className="row wrap" style={{ marginBottom: 12 }}>
                  <h3 style={{ margin: 0 }}>
                    ユーザー一覧（{filteredUsers.length}件）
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
                      {filteredUsers.map((u) => {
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
                              <div className="row wrap">
                                <button
                                  type="button"
                                  disabled={busy}
                                  title="全端末から強制ログアウト"
                                  onClick={() => {
                                    if (
                                      window.confirm(
                                        `${u.email || u.id} の全端末セッションを強制ログアウトしますか？`,
                                      )
                                    ) {
                                      void mutate(
                                        { action: "revoke_user_sessions", targetId: u.id },
                                        `${u.email || u.id} の全セッションを強制ログアウトしました。`,
                                      );
                                    }
                                  }}
                                >
                                  <LogOut size={14} />
                                  強制ログアウト
                                </button>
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
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </article>
            </>
          )}

          {tab === "sessions" && (
            <article>
              <h3>ログイン履歴・アクティブセッション管理</h3>
              <p>
                ログイン中の端末・IP・最終アクティブ時刻を確認し、個別セッションの失効やユーザー単位での全端末強制ログアウトを実行できます。
              </p>
              {data.sessions.length === 0 ? (
                <p>セッション履歴はまだ記録されていません。</p>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--line)", textAlign: "left" }}>
                        <th style={{ padding: "8px 6px" }}>ユーザー</th>
                        <th style={{ padding: "8px 6px" }}>端末 / ブラウザ</th>
                        <th style={{ padding: "8px 6px" }}>IP</th>
                        <th style={{ padding: "8px 6px" }}>最終アクティブ</th>
                        <th style={{ padding: "8px 6px" }}>状態</th>
                        <th style={{ padding: "8px 6px" }}>操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.sessions.map((s) => (
                        <tr key={s.id} style={{ borderBottom: "1px solid #18293f" }}>
                          <td style={{ padding: "10px 6px" }}>
                            {userEmailById(s.user_id)}
                          </td>
                          <td style={{ padding: "10px 6px" }}>{s.device_label}</td>
                          <td style={{ padding: "10px 6px" }}>
                            <code>{s.ip}</code>
                          </td>
                          <td style={{ padding: "10px 6px" }}>
                            {new Date(s.last_seen_at).toLocaleString()}
                          </td>
                          <td style={{ padding: "10px 6px" }}>
                            {s.revoked_at ? (
                              <span className="error">失効済</span>
                            ) : (
                              <span className="green">アクティブ</span>
                            )}
                          </td>
                          <td style={{ padding: "10px 6px" }}>
                            <div className="row wrap">
                              {!s.revoked_at && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void mutate(
                                      { action: "revoke_session", sessionId: s.id },
                                      "対象セッションを失効しました。",
                                    )
                                  }
                                >
                                  この端末を遮断
                                </button>
                              )}
                              <button
                                type="button"
                                className="danger"
                                disabled={busy}
                                onClick={() =>
                                  void mutate(
                                    { action: "revoke_user_sessions", targetId: s.user_id },
                                    "対象ユーザーの全端末を強制ログアウトしました。",
                                  )
                                }
                              >
                                全端末ログアウト
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
          )}

          {tab === "enterprise" && (
            <>
              <article style={{ marginBottom: 20 }}>
                <div className="row wrap">
                  <div>
                    <h3 style={{ margin: 0 }}>受講者進捗 CSV エクスポート</h3>
                    <p style={{ margin: "4px 0 0" }}>
                      全受講者のクリア件数・獲得XP・最終ログインを Excel 対応（UTF-8 BOM・数式インジェクション対策済）CSV で出力します。
                    </p>
                  </div>
                  <button
                    type="button"
                    className="primary push"
                    onClick={() => void downloadCsv()}
                  >
                    <Download size={16} />
                    進捗 CSV をダウンロード
                  </button>
                </div>
              </article>

              <article style={{ marginBottom: 20 }}>
                <h3>弱点分野の可視化（章別クリア率が低い順）</h3>
                <p>組織全体でつまずきやすいチャプターを抽出し、重点フォロー対象を把握できます。</p>
                <div className="grid">
                  {data.weakChapters.slice(0, 8).map((ch) => (
                    <div
                      key={ch.chapter}
                      style={{
                        border: "1px solid var(--line)",
                        borderRadius: 10,
                        padding: 12,
                      }}
                    >
                      <div className="row">
                        <code>CH {String(ch.chapter).padStart(2, "0")}</code>
                        <strong className="push">{ch.completionRate}%</strong>
                      </div>
                      <div style={{ margin: "4px 0 8px" }}>{ch.title}</div>
                      <progress max={100} value={ch.completionRate} />
                      <small>
                        {ch.clearedSlots} / {ch.totalSlots} 完了（{ch.lessonCount} 課題）
                      </small>
                    </div>
                  ))}
                </div>
              </article>

              <article style={{ marginBottom: 20 }}>
                <h3>課題アサイン管理</h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const ok = await mutate(
                      {
                        action: "create_assignment",
                        cohort: assignCohort,
                        targetUser: assignUser,
                        lessonId: assignLesson,
                        dueAt: assignDue,
                      },
                      "課題をアサインしました。",
                    );
                    if (ok) setAssignDue("");
                  }}
                >
                  <div className="grid">
                    <div>
                      <label htmlFor="assign-cohort">対象グループ / コホート名</label>
                      <input
                        id="assign-cohort"
                        required
                        maxLength={80}
                        value={assignCohort}
                        onChange={(e) => setAssignCohort(e.target.value)}
                        style={{ width: "100%" }}
                      />
                    </div>
                    <div>
                      <label htmlFor="assign-user">個別受講者（任意）</label>
                      <select
                        id="assign-user"
                        value={assignUser}
                        onChange={(e) => setAssignUser(e.target.value)}
                        style={{ width: "100%" }}
                      >
                        <option value="">グループ全員</option>
                        {data.users.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.email || u.displayName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="assign-lesson">アサインする課題</label>
                      <select
                        id="assign-lesson"
                        value={assignLesson}
                        onChange={(e) => setAssignLesson(Number(e.target.value))}
                        style={{ width: "100%" }}
                      >
                        {data.lessons.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="assign-due">期限（任意）</label>
                      <input
                        id="assign-due"
                        type="date"
                        value={assignDue}
                        onChange={(e) => setAssignDue(e.target.value)}
                        style={{ width: "100%" }}
                      />
                    </div>
                  </div>
                  <div>
                    <button className="primary" disabled={busy}>
                      課題をアサイン
                    </button>
                  </div>
                </form>

                {data.assignments.length > 0 && (
                  <div style={{ marginTop: 16 }}>
                    {data.assignments.map((a) => (
                      <div key={a.id} className="rowcard row wrap">
                        <div>
                          <strong>{a.title}</strong>
                          <div>
                            <small>
                              対象: {a.cohort}
                              {a.target_user ? ` / ${userEmailById(a.target_user)}` : "（全員）"}
                              {a.due_at
                                ? ` ・ 期限: ${new Date(a.due_at).toLocaleDateString()}`
                                : ""}
                            </small>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="danger push"
                          disabled={busy}
                          onClick={() =>
                            void mutate(
                              { action: "delete_assignment", id: a.id },
                              "アサインを削除しました。",
                            )
                          }
                        >
                          削除
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </article>

              <article>
                <h3>SSO（SAML 2.0 / OIDC）プロバイダ設定</h3>
                <p>
                  法人 IdP（Okta / Entra ID / Google Workspace 等）の接続設定を管理します。設定後、Supabase Auth の SAML/OIDC 設定と同期して運用します。
                </p>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const ok = await mutate(
                      {
                        action: "save_sso_provider",
                        name: ssoName,
                        protocol: ssoProtocol,
                        domain: ssoDomain,
                        issuerUrl: ssoIssuer,
                        clientId: ssoClientId,
                        metadataUrl: ssoMetadata,
                        enabled: ssoEnabled,
                      },
                      "SSO プロバイダ設定を保存しました。",
                    );
                    if (ok) {
                      setSsoName("");
                      setSsoDomain("");
                      setSsoIssuer("");
                      setSsoClientId("");
                      setSsoMetadata("");
                    }
                  }}
                >
                  <div className="grid">
                    <div>
                      <label htmlFor="sso-name">プロバイダ名</label>
                      <input
                        id="sso-name"
                        required
                        placeholder="例: Corp Okta"
                        value={ssoName}
                        onChange={(e) => setSsoName(e.target.value)}
                        style={{ width: "100%" }}
                      />
                    </div>
                    <div>
                      <label htmlFor="sso-proto">方式</label>
                      <select
                        id="sso-proto"
                        value={ssoProtocol}
                        onChange={(e) =>
                          setSsoProtocol(e.target.value as "SAML" | "OIDC")
                        }
                        style={{ width: "100%" }}
                      >
                        <option value="SAML">SAML 2.0</option>
                        <option value="OIDC">OIDC</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="sso-domain">許可メールドメイン</label>
                      <input
                        id="sso-domain"
                        required
                        placeholder="example.co.jp"
                        value={ssoDomain}
                        onChange={(e) => setSsoDomain(e.target.value)}
                        style={{ width: "100%" }}
                      />
                    </div>
                    <div>
                      <label htmlFor="sso-issuer">Issuer URL（https://必須）</label>
                      <input
                        id="sso-issuer"
                        type="url"
                        required
                        placeholder="https://idp.example.com/..."
                        value={ssoIssuer}
                        onChange={(e) => setSsoIssuer(e.target.value)}
                        style={{ width: "100%" }}
                      />
                    </div>
                    <div>
                      <label htmlFor="sso-client">Client ID / Entity ID</label>
                      <input
                        id="sso-client"
                        value={ssoClientId}
                        onChange={(e) => setSsoClientId(e.target.value)}
                        style={{ width: "100%" }}
                      />
                    </div>
                    <div>
                      <label htmlFor="sso-meta">Metadata URL（任意・https://）</label>
                      <input
                        id="sso-meta"
                        type="url"
                        value={ssoMetadata}
                        onChange={(e) => setSsoMetadata(e.target.value)}
                        style={{ width: "100%" }}
                      />
                    </div>
                  </div>
                  <label className="consent">
                    <input
                      type="checkbox"
                      checked={ssoEnabled}
                      onChange={(e) => setSsoEnabled(e.target.checked)}
                    />
                    この SSO プロバイダを有効にする
                  </label>
                  <div>
                    <button className="primary" disabled={busy}>
                      SSO 設定を保存
                    </button>
                  </div>
                </form>

                {data.ssoProviders.length > 0 && (
                  <div style={{ marginTop: 16 }}>
                    {data.ssoProviders.map((p) => (
                      <div key={p.id} className="rowcard row wrap">
                        <div>
                          <strong>
                            [{p.protocol}] {p.name}
                          </strong>{" "}
                          <small className={p.enabled ? "green" : ""}>
                            {p.enabled ? "有効" : "無効"}
                          </small>
                          <div>
                            <small>
                              ドメイン: <code>{p.domain}</code> ・ Issuer:{" "}
                              <code>{p.issuer_url}</code>
                            </small>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="danger push"
                          disabled={busy}
                          onClick={() =>
                            void mutate(
                              { action: "delete_sso_provider", id: p.id },
                              "SSO 設定を削除しました。",
                            )
                          }
                        >
                          削除
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            </>
          )}

          {tab === "security" && (
            <>
              <article style={{ marginBottom: 20 }}>
                <div className="row wrap" style={{ marginBottom: 12 }}>
                  <h3 style={{ margin: 0 }}>不正検知アラート・モデレーション</h3>
                  <select
                    className="push"
                    aria-label="アラート状態で絞り込み"
                    value={alertFilter}
                    onChange={(e) =>
                      setAlertFilter(
                        e.target.value as
                          | "all"
                          | "open"
                          | "reviewed"
                          | "dismissed"
                          | "actioned",
                      )
                    }
                  >
                    <option value="all">すべて</option>
                    <option value="open">未対応のみ</option>
                    <option value="reviewed">確認済</option>
                    <option value="dismissed">誤検知/却下</option>
                    <option value="actioned">対処済</option>
                  </select>
                </div>
                <p>
                  他ユーザー発行 FLAG の使い回し・短時間の連続誤答（総当たり）・5秒未満の異常クリアを自動記録します。
                </p>

                {filteredAlerts.length === 0 ? (
                  <p>該当する不正検知アラートはありません。</p>
                ) : (
                  filteredAlerts.map((a) => (
                    <div
                      key={a.id}
                      style={{
                        border: "1px solid var(--line)",
                        borderLeft: `4px solid ${a.severity === "high" ? "#ff6684" : a.severity === "medium" ? "#ffb020" : "#41dfff"}`,
                        borderRadius: 10,
                        padding: 14,
                        marginBottom: 12,
                      }}
                    >
                      <div className="row wrap">
                        <strong>
                          [{a.severity.toUpperCase()}] {ALERT_KIND_LABEL[a.kind]}
                        </strong>
                        <code>{ALERT_STATUS_LABEL[a.status]}</code>
                        <small className="push">
                          {new Date(a.created_at).toLocaleString()}
                        </small>
                      </div>
                      <p style={{ margin: "6px 0" }}>{a.detail}</p>
                      <small>対象ユーザー: {userEmailById(a.user_id)}</small>
                      <div className="row wrap" style={{ marginTop: 10 }}>
                        <input
                          placeholder="モデレーションメモ"
                          value={alertNotes[a.id] ?? a.resolution_note ?? ""}
                          onChange={(e) =>
                            setAlertNotes((prev) => ({
                              ...prev,
                              [a.id]: e.target.value,
                            }))
                          }
                          style={{ flex: 1, minWidth: 200 }}
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void mutate(
                              {
                                action: "resolve_alert",
                                id: a.id,
                                status: "reviewed",
                                note: alertNotes[a.id] ?? a.resolution_note ?? "",
                              },
                              "アラートを確認済にしました。",
                            )
                          }
                        >
                          確認済
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void mutate(
                              {
                                action: "resolve_alert",
                                id: a.id,
                                status: "dismissed",
                                note: alertNotes[a.id] ?? a.resolution_note ?? "",
                              },
                              "アラートを却下しました。",
                            )
                          }
                        >
                          却下
                        </button>
                        <button
                          type="button"
                          className="primary"
                          disabled={busy}
                          onClick={() =>
                            void mutate(
                              {
                                action: "resolve_alert",
                                id: a.id,
                                status: "actioned",
                                note: alertNotes[a.id] ?? a.resolution_note ?? "",
                              },
                              "アラートを対処済にしました。",
                            )
                          }
                        >
                          対処済
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </article>

              <article>
                <h3>監査ログ（最新50件）</h3>
                {data.logs.length === 0 ? (
                  <p>記録はまだありません。</p>
                ) : (
                  <div style={{ maxHeight: 320, overflow: "auto" }}>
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
        </>
      )}
    </main>
  );
}

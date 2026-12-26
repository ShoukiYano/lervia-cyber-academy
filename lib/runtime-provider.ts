import { randomUUID } from "node:crypto";

export type RuntimeProviderKind =
  | "browser-sim"
  | "docker-isolated"
  | "cloud-wireguard-ws";

export type RuntimeStatus = "STOPPED" | "STARTING" | "RUNNING" | "ERROR";

export type RuntimeConnection = {
  mode: RuntimeProviderKind;
  targetIp: string;
  hostname: string;
  /** Optional WebSocket URL for real container TTY streaming */
  wsTerminalUrl?: string;
  /** Optional WireGuard VPN profile snippet for isolated lab networks */
  wireguardConfig?: string;
  isolated: true;
};

export type RuntimeInstance = {
  instanceId: string;
  ownerId: string;
  machineSlug: string;
  provider: RuntimeProviderKind;
  status: RuntimeStatus;
  startedAt: number;
  expiresAt: number;
  connection: RuntimeConnection;
};

export type SpawnProvision = {
  machineName: string;
  userCluePath: string;
  userArtifact: string;
  rootCluePath: string;
  rootArtifact: string;
};

export type SpawnRequest = {
  ownerId: string;
  machineSlug: string;
  ttlMs?: number;
  provision?: SpawnProvision;
};

export type VpnProfile = {
  filename: string;
  clientIp: string;
  subnet: string;
  config: string;
  live: boolean;
};

export type ExecResult = {
  stdout: string;
  exitCode: number;
};

/**
 * Abstraction layer for lab machine execution backends.
 * Today: BrowserSimRuntimeProvider (deterministic in-memory educational simulation).
 * Future: Swap in DockerRuntimeProvider or CloudWireGuardProvider via LAB_RUNTIME_PROVIDER
 * without modifying the /machines UI or grading workflow.
 */
export interface LabRuntimeProvider {
  readonly kind: RuntimeProviderKind;
  readonly label: string;
  spawn(req: SpawnRequest): Promise<RuntimeInstance>;
  extend(instance: RuntimeInstance, extraMs: number): Promise<RuntimeInstance>;
  terminate(instance: RuntimeInstance): Promise<void>;
  getVpnProfile(ownerId: string): Promise<VpnProfile>;
  issueWsTerminalUrl(instance: RuntimeInstance): Promise<string | null>;
  healthCheck(): Promise<{ ok: boolean; provider: RuntimeProviderKind; note: string }>;
}

const DEFAULT_TTL_MS = 60 * 60 * 1000; // 60 minutes

export class BrowserSimRuntimeProvider implements LabRuntimeProvider {
  readonly kind: RuntimeProviderKind = "browser-sim";
  readonly label = "Browser Sandbox Simulator";

  async spawn(req: SpawnRequest): Promise<RuntimeInstance> {
    const now = Date.now();
    const ttl = req.ttlMs ?? DEFAULT_TTL_MS;
    const octet =
      10 +
      (Array.from(req.machineSlug).reduce((a, c) => a + c.charCodeAt(0), 0) %
        220);

    return {
      instanceId: randomUUID(),
      ownerId: req.ownerId,
      machineSlug: req.machineSlug,
      provider: this.kind,
      status: "RUNNING",
      startedAt: now,
      expiresAt: now + ttl,
      connection: {
        mode: this.kind,
        targetIp: `10.10.42.${octet}`,
        hostname: `${req.machineSlug}.lab.internal`,
        isolated: true,
      },
    };
  }

  async extend(
    instance: RuntimeInstance,
    extraMs: number,
  ): Promise<RuntimeInstance> {
    return {
      ...instance,
      expiresAt: Math.max(instance.expiresAt, Date.now()) + extraMs,
    };
  }

  async terminate(_instance: RuntimeInstance): Promise<void> {
    // Stateless simulation: instance record is cleared by the session store.
    void _instance;
  }

  async getVpnProfile(ownerId: string): Promise<VpnProfile> {
    const octet =
      10 +
      (Array.from(ownerId).reduce((a, c) => a + c.charCodeAt(0), 0) % 230);
    const clientIp = `10.13.13.${octet}`;
    const config = [
      "# STUDY CYBER ACADEMY — WireGuard 接続テンプレート",
      "# 現在 LAB_RUNTIME_PROVIDER=browser-sim のためテンプレートを出力しています。",
      "# ローカル端末から実際に接続するには orchestrator/ で docker compose up -d --build を実行し、",
      "# .env.local に LAB_RUNTIME_PROVIDER=cloud-wireguard-ws と LAB_ORCHESTRATOR_URL を設定してから再ダウンロードしてください。",
      "[Interface]",
      "PrivateKey = <AUTO_GENERATED_WHEN_ORCHESTRATOR_CONNECTED>",
      `Address = ${clientIp}/32`,
      "DNS = 1.1.1.1",
      "",
      "[Peer]",
      "PublicKey = <WIREGUARD_SERVER_PUBLIC_KEY>",
      "Endpoint = 127.0.0.1:51820",
      "AllowedIPs = 10.10.0.0/16",
      "PersistentKeepalive = 25",
      "",
    ].join("\n");
    return {
      filename: "study-academy-wg.conf",
      clientIp,
      subnet: "10.10.0.0/16",
      config,
      live: false,
    };
  }

  async issueWsTerminalUrl(_instance: RuntimeInstance): Promise<string | null> {
    void _instance;
    return null;
  }

  async healthCheck() {
    return {
      ok: true,
      provider: this.kind,
      note: "ブラウザ内仮想サンドボックス（ユーザーごとに完全分離）で稼働中",
    };
  }
}

/**
 * Adapter stub for future isolated Docker / Cloud WireGuard + WebSocket container orchestrator.
 * Activates only when LAB_RUNTIME_PROVIDER=docker-isolated or cloud-wireguard-ws
 * and LAB_ORCHESTRATOR_URL is configured.
 */
export class RemoteContainerRuntimeProvider implements LabRuntimeProvider {
  readonly kind: RuntimeProviderKind;
  readonly label: string;
  private readonly endpoint: string;
  private readonly apiKey: string;

  constructor(
    kind: "docker-isolated" | "cloud-wireguard-ws",
    endpoint: string,
    apiKey: string,
  ) {
    this.kind = kind;
    this.label =
      kind === "docker-isolated"
        ? "Isolated Docker Container Runtime"
        : "Cloud Container Runtime (WireGuard / WebSocket)";
    this.endpoint = endpoint.replace(/\/+$/, "");
    this.apiKey = apiKey;
  }

  private headers(): HeadersInit {
    return {
      "Content-Type": "application/json",
      ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
    };
  }

  async spawn(req: SpawnRequest): Promise<RuntimeInstance> {
    const res = await fetch(`${this.endpoint}/instances`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify(req),
    });
    if (!res.ok) {
      throw new Error(`Remote runtime spawn failed (${res.status})`);
    }
    return (await res.json()) as RuntimeInstance;
  }

  async extend(
    instance: RuntimeInstance,
    extraMs: number,
  ): Promise<RuntimeInstance> {
    const res = await fetch(
      `${this.endpoint}/instances/${encodeURIComponent(instance.instanceId)}/extend`,
      {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify({ extraMs }),
      },
    );
    if (!res.ok) {
      throw new Error(`Remote runtime extend failed (${res.status})`);
    }
    return (await res.json()) as RuntimeInstance;
  }

  async terminate(instance: RuntimeInstance): Promise<void> {
    await fetch(
      `${this.endpoint}/instances/${encodeURIComponent(instance.instanceId)}`,
      {
        method: "DELETE",
        headers: this.headers(),
      },
    );
  }

  async getVpnProfile(ownerId: string): Promise<VpnProfile> {
    const res = await fetch(`${this.endpoint}/vpn/profile`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({ ownerId }),
    });
    if (!res.ok) {
      throw new Error(`Remote VPN profile fetch failed (${res.status})`);
    }
    const data = (await res.json()) as Omit<VpnProfile, "live">;
    return { ...data, live: true };
  }

  async issueWsTerminalUrl(instance: RuntimeInstance): Promise<string | null> {
    const res = await fetch(
      `${this.endpoint}/instances/${encodeURIComponent(instance.instanceId)}/ws-ticket`,
      {
        method: "POST",
        headers: this.headers(),
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { wsTerminalUrl?: string };
    return data.wsTerminalUrl || null;
  }

  async healthCheck() {
    return {
      ok: Boolean(this.endpoint),
      provider: this.kind,
      note: this.endpoint
        ? `外部オーケストレータ接続設定済み (${this.kind})`
        : "LAB_ORCHESTRATOR_URL 未設定のためブラウザシミュレーションにフォールバックします",
    };
  }
}

export function getRuntimeProvider(): LabRuntimeProvider {
  const configured = process.env.LAB_RUNTIME_PROVIDER as
    | RuntimeProviderKind
    | undefined;
  const endpoint = process.env.LAB_ORCHESTRATOR_URL || "";
  const apiKey = process.env.LAB_ORCHESTRATOR_TOKEN || "";

  if (
    (configured === "docker-isolated" ||
      configured === "cloud-wireguard-ws") &&
    endpoint
  ) {
    return new RemoteContainerRuntimeProvider(configured, endpoint, apiKey);
  }
  return new BrowserSimRuntimeProvider();
}

import http from "node:http";
import net from "node:net";
import fs from "node:fs";
import path from "node:path";
import {
  createHash,
  generateKeyPairSync,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";

const PORT = Number(process.env.PORT || 4400);
const TOKEN = process.env.LAB_ORCHESTRATOR_TOKEN || "";
const DOCKER_SOCKET = process.env.DOCKER_SOCKET || "/var/run/docker.sock";
const DOCKER_NETWORK = process.env.LAB_DOCKER_NETWORK || "study_lab_net";
const TARGET_IMAGE = process.env.LAB_TARGET_IMAGE || "study-lab-target:latest";
const WG_ENDPOINT = process.env.WG_PUBLIC_ENDPOINT || "127.0.0.1";
const WG_PORT = Number(process.env.WG_PORT || 51820);
const WG_CONFIG_DIR = process.env.WG_CONFIG_DIR || "/wg-config";
const WG_CONTAINER = process.env.WG_CONTAINER_NAME || "study-wireguard";
const PUBLIC_WS_URL = (process.env.PUBLIC_WS_URL || "ws://127.0.0.1:4400").replace(/\/+$/, "");
const MAX_TTL_MS = 3 * 60 * 60 * 1000;
const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

/** @type {Map<string, { instanceId: string, containerId: string, networkId: string, ownerId: string, machineSlug: string, targetIp: string, startedAt: number, expiresAt: number }>} */
const instances = new Map();
/** @type {Map<string, { privateKey: string, publicKey: string, clientIp: string }>} */
const vpnPeers = new Map();
/** @type {Map<string, { instanceId: string, ownerId: string, expiresAt: number }>} */
const wsTickets = new Map();
let nextPeerOctet = 10;
let nextIsoSubnet = 50;

function safeTokenMatch(authHeader) {
  if (!TOKEN) return false;
  const match = /^Bearer\s+(\S+)$/i.exec((authHeader || "").trim());
  if (!match) return false;
  const a = Buffer.from(match[1], "utf8");
  const b = Buffer.from(TOKEN, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

function generateWireGuardKeyPair() {
  const { publicKey, privateKey } = generateKeyPairSync("x25519");
  const privDer = privateKey.export({ format: "der", type: "pkcs8" });
  const pubDer = publicKey.export({ format: "der", type: "spki" });
  return {
    privateKey: privDer.subarray(privDer.length - 32).toString("base64"),
    publicKey: pubDer.subarray(pubDer.length - 32).toString("base64"),
  };
}

function dockerRequest(method, apiPath, body) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        socketPath: DOCKER_SOCKET,
        path: apiPath,
        method,
        headers: payload
          ? {
              "Content-Type": "application/json",
              "Content-Length": Buffer.byteLength(payload),
            }
          : undefined,
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          let json = null;
          try {
            json = text ? JSON.parse(text) : null;
          } catch {
            json = text;
          }
          resolve({ status: res.statusCode || 500, data: json });
        });
      },
    );
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function execInContainer(containerName, cmd) {
  const created = await dockerRequest(
    "POST",
    `/containers/${encodeURIComponent(containerName)}/exec`,
    { AttachStdout: true, AttachStderr: true, Cmd: cmd },
  );
  if (created.status !== 201 || !created.data?.Id) return;
  await dockerRequest("POST", `/exec/${created.data.Id}/start`, {
    Detach: false,
    Tty: false,
  });
}

function readServerPublicKey() {
  const candidates = [
    path.join(WG_CONFIG_DIR, "server", "publickey-server"),
    path.join(WG_CONFIG_DIR, "publickey-server"),
  ];
  for (const p of candidates) {
    try {
      const val = fs.readFileSync(p, "utf8").trim();
      if (val) return val;
    } catch {
      // try next path
    }
  }
  return "";
}

async function registerPeerInWireGuard(peer) {
  const wgConfPath = path.join(WG_CONFIG_DIR, "wg_confs", "wg0.conf");
  const block = `\n[Peer]\n# study-academy user\nPublicKey = ${peer.publicKey}\nAllowedIPs = ${peer.clientIp}/32\n`;
  try {
    const current = fs.readFileSync(wgConfPath, "utf8");
    if (!current.includes(peer.publicKey)) {
      fs.appendFileSync(wgConfPath, block, "utf8");
      await execInContainer(WG_CONTAINER, [
        "bash",
        "-c",
        "wg syncconf wg0 <(wg-quick strip wg0)",
      ]).catch(() => null);
    }
  } catch {
    // WireGuard container may still be initializing
  }
}

async function removeContainer(containerId, networkId) {
  if (containerId) {
    await dockerRequest(
      "DELETE",
      `/containers/${encodeURIComponent(containerId)}?force=true`,
    ).catch(() => null);
  }
  if (networkId && networkId !== DOCKER_NETWORK) {
    await dockerRequest(
      "POST",
      `/networks/${encodeURIComponent(networkId)}/disconnect`,
      { Container: WG_CONTAINER, Force: true },
    ).catch(() => null);
    await dockerRequest(
      "DELETE",
      `/networks/${encodeURIComponent(networkId)}`,
    ).catch(() => null);
  }
}

async function createIsolatedUserNetwork(safeOwner, instanceTag) {
  if (nextIsoSubnet > 240) nextIsoSubnet = 50;
  const thirdOctet = nextIsoSubnet++;
  const netName = `study-iso-${safeOwner}-${instanceTag}`;
  const created = await dockerRequest("POST", "/networks/create", {
    Name: netName,
    Driver: "bridge",
    Internal: true,
    CheckDuplicate: true,
    IPAM: {
      Config: [{ Subnet: `10.10.${thirdOctet}.0/29` }],
    },
    Labels: {
      "study.academy.managed": "true",
      "study.academy.owner": safeOwner,
    },
  });
  if (created.status !== 201 || !created.data?.Id) {
    throw new Error(`Isolated network create failed: ${JSON.stringify(created.data)}`);
  }
  const networkId = created.data.Id;
  // Attach WireGuard gateway so ONLY the VPN gateway can reach this user's isolated container
  await dockerRequest(
    "POST",
    `/networks/${encodeURIComponent(networkId)}/connect`,
    { Container: WG_CONTAINER },
  ).catch(() => null);
  return { networkId, netName, fallbackIp: `10.10.${thirdOctet}.3` };
}

async function spawnTargetContainer(reqBody) {
  const { ownerId, machineSlug, ttlMs = 3600_000, provision = {} } = reqBody;
  if (!ownerId || !machineSlug) {
    throw new Error("ownerId and machineSlug are required");
  }

  // Enforce 1 active container per user
  for (const [id, inst] of instances) {
    if (inst.ownerId === ownerId) {
      await removeContainer(inst.containerId, inst.networkId);
      instances.delete(id);
    }
  }

  const instanceId = randomUUID();
  const safeSlug = String(machineSlug).replace(/[^a-z0-9-]/gi, "").slice(0, 24);
  const safeOwner = String(ownerId).replace(/[^a-z0-9-]/gi, "").slice(0, 12);
  const tag = instanceId.slice(0, 6);
  const containerName = `study-lab-${safeSlug}-${safeOwner}-${tag}`;

  const { networkId, netName, fallbackIp } = await createIsolatedUserNetwork(
    safeOwner,
    tag,
  );

  const env = [
    `MACHINE_NAME=${provision.machineName || safeSlug}`,
    `MACHINE_SLUG=${safeSlug}`,
    ...(provision.userCluePath ? [`USER_CLUE_PATH=${provision.userCluePath}`] : []),
    ...(provision.userArtifact ? [`USER_ARTIFACT=${provision.userArtifact}`] : []),
    ...(provision.rootCluePath ? [`ROOT_CLUE_PATH=${provision.rootCluePath}`] : []),
    ...(provision.rootArtifact ? [`ROOT_ARTIFACT=${provision.rootArtifact}`] : []),
  ];

  const createRes = await dockerRequest(
    "POST",
    `/containers/create?name=${encodeURIComponent(containerName)}`,
    {
      Image: TARGET_IMAGE,
      Hostname: `${safeSlug}.lab.internal`,
      Env: env,
      Labels: {
        "study.academy.managed": "true",
        "study.academy.owner": String(ownerId),
        "study.academy.machine": safeSlug,
      },
      HostConfig: {
        Memory: 128 * 1024 * 1024,
        NanoCpus: 500_000_000,
        PidsLimit: 64,
        NetworkMode: netName,
        AutoRemove: true,
      },
    },
  );

  if (createRes.status !== 201 || !createRes.data?.Id) {
    await removeContainer("", networkId);
    throw new Error(`Docker create failed: ${JSON.stringify(createRes.data)}`);
  }

  const containerId = createRes.data.Id;
  const startRes = await dockerRequest("POST", `/containers/${containerId}/start`);
  if (startRes.status !== 204 && startRes.status !== 304) {
    await removeContainer(containerId, networkId);
    throw new Error(`Docker start failed (${startRes.status})`);
  }

  const inspect = await dockerRequest("GET", `/containers/${containerId}/json`);
  const targetIp =
    inspect.data?.NetworkSettings?.Networks?.[netName]?.IPAddress || fallbackIp;

  const now = Date.now();
  const clampedTtl = Math.min(Math.max(ttlMs, 300_000), MAX_TTL_MS);
  const record = {
    instanceId,
    containerId,
    networkId,
    ownerId,
    machineSlug: safeSlug,
    targetIp,
    startedAt: now,
    expiresAt: now + clampedTtl,
  };
  instances.set(instanceId, record);

  return {
    instanceId,
    ownerId,
    machineSlug: safeSlug,
    provider: "cloud-wireguard-ws",
    status: "RUNNING",
    startedAt: record.startedAt,
    expiresAt: record.expiresAt,
    connection: {
      mode: "cloud-wireguard-ws",
      targetIp,
      hostname: `${safeSlug}.lab.internal`,
      isolated: true,
    },
  };
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > 65536) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve(text ? JSON.parse(text) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

    if (req.method === "GET" && url.pathname === "/health") {
      const ping = await dockerRequest("GET", "/_ping").catch(() => ({
        status: 500,
      }));
      return sendJson(res, 200, {
        ok: ping.status === 200,
        docker: ping.status === 200,
        wireguardReady: Boolean(readServerPublicKey()),
        activeInstances: instances.size,
      });
    }

    if (!safeTokenMatch(req.headers.authorization)) {
      return sendJson(res, 401, { error: "Unauthorized" });
    }

    if (req.method === "POST" && url.pathname === "/vpn/profile") {
      const body = await readJson(req);
      const ownerId = String(body.ownerId || "").trim();
      if (!ownerId) return sendJson(res, 400, { error: "ownerId required" });

      let peer = vpnPeers.get(ownerId);
      if (!peer) {
        if (nextPeerOctet >= 250) nextPeerOctet = 10;
        const keys = generateWireGuardKeyPair();
        peer = {
          privateKey: keys.privateKey,
          publicKey: keys.publicKey,
          clientIp: `10.13.13.${nextPeerOctet++}`,
        };
        vpnPeers.set(ownerId, peer);
        await registerPeerInWireGuard(peer);
      }

      const serverPub = readServerPublicKey() || "<WAIT_FOR_WIREGUARD_INIT>";
      const config = [
        "[Interface]",
        `PrivateKey = ${peer.privateKey}`,
        `Address = ${peer.clientIp}/32`,
        "DNS = 1.1.1.1",
        "",
        "[Peer]",
        `PublicKey = ${serverPub}`,
        `Endpoint = ${WG_ENDPOINT}:${WG_PORT}`,
        "AllowedIPs = 10.10.0.0/16",
        "PersistentKeepalive = 25",
        "",
      ].join("\n");

      return sendJson(res, 200, {
        filename: "study-academy-wg.conf",
        clientIp: peer.clientIp,
        subnet: "10.10.0.0/16",
        config,
      });
    }

    if (req.method === "POST" && url.pathname === "/instances") {
      const body = await readJson(req);
      const spawned = await spawnTargetContainer(body);
      return sendJson(res, 200, spawned);
    }

    const extendMatch = /^\/instances\/([^/]+)\/extend$/.exec(url.pathname);
    if (req.method === "POST" && extendMatch) {
      const id = decodeURIComponent(extendMatch[1]);
      const inst = instances.get(id);
      if (!inst) return sendJson(res, 404, { error: "Instance not found" });
      const body = await readJson(req);
      const extraMs = Number(body.extraMs || 1800_000);
      inst.expiresAt = Math.min(
        inst.startedAt + MAX_TTL_MS,
        Math.max(inst.expiresAt, Date.now()) + extraMs,
      );
      return sendJson(res, 200, {
        instanceId: inst.instanceId,
        ownerId: inst.ownerId,
        machineSlug: inst.machineSlug,
        provider: "cloud-wireguard-ws",
        status: "RUNNING",
        startedAt: inst.startedAt,
        expiresAt: inst.expiresAt,
        connection: {
          mode: "cloud-wireguard-ws",
          targetIp: inst.targetIp,
          hostname: `${inst.machineSlug}.lab.internal`,
          isolated: true,
        },
      });
    }

    const ticketMatch = /^\/instances\/([^/]+)\/ws-ticket$/.exec(url.pathname);
    if (req.method === "POST" && ticketMatch) {
      const id = decodeURIComponent(ticketMatch[1]);
      const inst = instances.get(id);
      if (!inst || inst.expiresAt <= Date.now()) {
        return sendJson(res, 404, { error: "Instance not found" });
      }
      const ticket = randomBytes(24).toString("base64url");
      wsTickets.set(ticket, {
        instanceId: inst.instanceId,
        ownerId: inst.ownerId,
        expiresAt: Date.now() + 60_000,
      });
      return sendJson(res, 200, {
        wsTerminalUrl: `${PUBLIC_WS_URL}/ws/terminal?ticket=${encodeURIComponent(ticket)}`,
      });
    }

    const delMatch = /^\/instances\/([^/]+)$/.exec(url.pathname);
    if (req.method === "DELETE" && delMatch) {
      const id = decodeURIComponent(delMatch[1]);
      const inst = instances.get(id);
      if (inst) {
        await removeContainer(inst.containerId, inst.networkId);
        instances.delete(id);
      }
      return sendJson(res, 200, { ok: true });
    }

    return sendJson(res, 404, { error: "Not found" });
  } catch (err) {
    return sendJson(res, 500, {
      error: err instanceof Error ? err.message : "Internal error",
    });
  }
});

function encodeWsFrame(payload, opcode = 0x1) {
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(payload, "utf8");
  const len = data.length;
  let header;
  if (len < 126) {
    header = Buffer.from([0x80 | opcode, len]);
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, data]);
}

function attachWsTerminal(wsSocket, inst) {
  let execId = "";
  let dockerSock = null;
  let wsBuf = Buffer.alloc(0);

  const closeAll = () => {
    try {
      dockerSock?.destroy();
    } catch {
      // ignore
    }
    try {
      wsSocket.destroy();
    } catch {
      // ignore
    }
  };

  dockerRequest(
    "POST",
    `/containers/${encodeURIComponent(inst.containerId)}/exec`,
    {
      AttachStdin: true,
      AttachStdout: true,
      AttachStderr: true,
      Tty: true,
      User: "student",
      WorkingDir: "/home/student",
      Env: ["TERM=xterm-256color"],
      Cmd: ["/bin/bash", "-l"],
    },
  )
    .then((res) => {
      if (res.status !== 201 || !res.data?.Id) {
        wsSocket.write(encodeWsFrame("\r\n[error] Failed to start container shell.\r\n"));
        closeAll();
        return;
      }
      execId = res.data.Id;
      const startBody = JSON.stringify({ Detach: false, Tty: true });
      dockerSock = net.createConnection(DOCKER_SOCKET, () => {
        dockerSock.write(
          `POST /exec/${execId}/start HTTP/1.1\r\n` +
            `Host: docker\r\n` +
            `Content-Type: application/json\r\n` +
            `Connection: Upgrade\r\n` +
            `Upgrade: tcp\r\n` +
            `Content-Length: ${Buffer.byteLength(startBody)}\r\n\r\n` +
            startBody,
        );
      });

      let headerStripped = false;
      let headerBuf = Buffer.alloc(0);
      dockerSock.on("data", (chunk) => {
        if (!headerStripped) {
          headerBuf = Buffer.concat([headerBuf, chunk]);
          const idx = headerBuf.indexOf("\r\n\r\n");
          if (idx === -1) return;
          headerStripped = true;
          const rest = headerBuf.subarray(idx + 4);
          if (rest.length > 0 && !wsSocket.destroyed) {
            wsSocket.write(encodeWsFrame(rest, 0x1));
          }
          return;
        }
        if (!wsSocket.destroyed) {
          wsSocket.write(encodeWsFrame(chunk, 0x1));
        }
      });

      dockerSock.on("close", closeAll);
      dockerSock.on("error", closeAll);
    })
    .catch(closeAll);

  wsSocket.on("data", (chunk) => {
    wsBuf = Buffer.concat([wsBuf, chunk]);
    while (wsBuf.length >= 2) {
      const opcode = wsBuf[0] & 0x0f;
      const masked = (wsBuf[1] & 0x80) !== 0;
      let payloadLen = wsBuf[1] & 0x7f;
      let offset = 2;
      if (payloadLen === 126) {
        if (wsBuf.length < 4) return;
        payloadLen = wsBuf.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (wsBuf.length < 10) return;
        payloadLen = Number(wsBuf.readBigUInt64BE(2));
        offset = 10;
      }
      const totalLen = offset + (masked ? 4 : 0) + payloadLen;
      if (wsBuf.length < totalLen) return;

      let payload = wsBuf.subarray(offset + (masked ? 4 : 0), totalLen);
      if (masked) {
        const maskKey = wsBuf.subarray(offset, offset + 4);
        const unmasked = Buffer.alloc(payloadLen);
        for (let i = 0; i < payloadLen; i++) {
          unmasked[i] = payload[i] ^ maskKey[i % 4];
        }
        payload = unmasked;
      }
      wsBuf = wsBuf.subarray(totalLen);

      if (opcode === 0x8) {
        closeAll();
        return;
      }
      if (opcode === 0x9) {
        wsSocket.write(encodeWsFrame(payload, 0xa));
        continue;
      }
      if (opcode === 0x1 || opcode === 0x2) {
        const str = payload.toString("utf8");
        if (str.startsWith("\u0000RESIZE:")) {
          const [, cols, rows] = str.split(":");
          const c = Number(cols);
          const r = Number(rows);
          if (execId && c > 0 && r > 0) {
            dockerRequest(
              "POST",
              `/exec/${execId}/resize?h=${Math.min(200, r)}&w=${Math.min(400, c)}`,
            ).catch(() => null);
          }
          continue;
        }
        if (dockerSock && !dockerSock.destroyed) {
          dockerSock.write(payload);
        }
      }
    }
  });

  wsSocket.on("close", closeAll);
  wsSocket.on("error", closeAll);
}

server.on("upgrade", (req, socket) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    if (url.pathname !== "/ws/terminal") {
      socket.destroy();
      return;
    }
    const ticketKey = url.searchParams.get("ticket") || "";
    const ticket = wsTickets.get(ticketKey);
    wsTickets.delete(ticketKey);
    if (!ticket || ticket.expiresAt <= Date.now()) {
      socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
      socket.destroy();
      return;
    }
    const inst = instances.get(ticket.instanceId);
    if (!inst || inst.ownerId !== ticket.ownerId || inst.expiresAt <= Date.now()) {
      socket.write("HTTP/1.1 404 Not Found\r\n\r\n");
      socket.destroy();
      return;
    }
    const key = req.headers["sec-websocket-key"];
    if (typeof key !== "string") {
      socket.write("HTTP/1.1 400 Bad Request\r\n\r\n");
      socket.destroy();
      return;
    }
    const accept = createHash("sha1").update(key + WS_GUID).digest("base64");
    socket.write(
      "HTTP/1.1 101 Switching Protocols\r\n" +
        "Upgrade: websocket\r\n" +
        "Connection: Upgrade\r\n" +
        `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
    attachWsTerminal(socket, inst);
  } catch {
    socket.destroy();
  }
});

// Auto-reap expired containers & tickets every 60 seconds
setInterval(async () => {
  const now = Date.now();
  for (const [k, t] of wsTickets) {
    if (t.expiresAt <= now) wsTickets.delete(k);
  }
  for (const [id, inst] of instances) {
    if (inst.expiresAt <= now) {
      await removeContainer(inst.containerId, inst.networkId);
      instances.delete(id);
    }
  }
}, 60_000).unref();

server.listen(PORT, "0.0.0.0", () => {
  console.log(`[study-orchestrator] listening on :${PORT}`);
});

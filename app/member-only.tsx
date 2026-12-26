"use client";
import { useEffect, useState } from "react";
import { db } from "./labs/client";
import {
  clearActivity,
  isIdleExpired,
  readLastActivity,
  touchActivity,
} from "../lib/idle-timeout";
export default function MemberOnly({
  children,
}: {
  children: React.ReactNode;
}) {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    const deny = (reason?: "idle") => {
      setAllowed(false);
      location.replace(reason === "idle" ? "/?auth=idle" : "/?auth=register");
    };
    const client = db;
    if (!client) {
      deny();
      return;
    }
    let active = true;
    let lastTouch = 0;
    const onActivity = () => {
      const now = Date.now();
      if (now - lastTouch > 15_000) {
        lastTouch = now;
        touchActivity(now);
      }
    };
    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    for (const ev of events) {
      window.addEventListener(ev, onActivity, { passive: true });
    }
    const timer = setInterval(async () => {
      if (isIdleExpired(readLastActivity())) {
        clearActivity();
        await client.auth.signOut().catch(() => null);
        if (active) deny("idle");
      }
    }, 30_000);

    const { data } = client.auth.onAuthStateChange((event, session) => {
      if (!session || session.user.is_anonymous) {
        deny();
        return;
      }
      if (event === "INITIAL_SESSION" || event === "SIGNED_IN") {
        setTimeout(async () => {
          if (!active) return;
          if (
            event === "INITIAL_SESSION" &&
            isIdleExpired(readLastActivity())
          ) {
            clearActivity();
            await client.auth.signOut().catch(() => null);
            if (active) deny("idle");
            return;
          }
          const user = await client.auth
            .getUser()
            .then((r) => r.data.user)
            .catch(() => null);
          if (active) {
            if (user && !user.is_anonymous && user.id === session.user.id) {
              touchActivity();
              setAllowed(true);
            } else deny();
          }
        }, 0);
      }
    });
    return () => {
      active = false;
      clearInterval(timer);
      for (const ev of events) window.removeEventListener(ev, onActivity);
      data.subscription.unsubscribe();
    };
  }, []);
  return allowed ? (
    children
  ) : (
    <p role="status">ログイン状態を確認しています…</p>
  );
}

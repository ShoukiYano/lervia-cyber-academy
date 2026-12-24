"use client";
import { useEffect, useState } from "react";
import { db } from "./labs/client";
export default function MemberOnly({
  children,
}: {
  children: React.ReactNode;
}) {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    const deny = () => {
      setAllowed(false);
      location.replace("/?auth=register");
    };
    const client = db;
    if (!client) {
      deny();
      return;
    }
    let active = true;
    const { data } = client.auth.onAuthStateChange((event, session) => {
      if (!session || session.user.is_anonymous) {
        deny();
        return;
      }
      if (event === "INITIAL_SESSION" || event === "SIGNED_IN") {
        setTimeout(async () => {
          if (!active) return;
          const user = await client.auth
            .getUser()
            .then((r) => r.data.user)
            .catch(() => null);
          if (active) {
            if (user && !user.is_anonymous && user.id === session.user.id)
              setAllowed(true);
            else deny();
          }
        }, 0);
      }
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);
  return allowed ? (
    children
  ) : (
    <p role="status">ログイン状態を確認しています…</p>
  );
}

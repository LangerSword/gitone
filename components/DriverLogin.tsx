"use client";
import { useEffect, useState } from "react";
import type { Collection } from "@/lib/grid";
export async function account(
  action: string,
  fields: Record<string, string> = {},
) {
  const r = await fetch("/api/driver", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...fields }),
  });
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "Try again");
  return data;
}
export function DriverLogin({ sync }: { sync: (items: Collection[]) => void }) {
  const [who, setWho] = useState("");
  const [name, setName] = useState("");
  const [proof, setProof] = useState("");
  const [gist, setGist] = useState("");
  const [message, setMessage] = useState("");
  const [oauth, setOauth] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch("/api/driver", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (!alive) return;
        setOauth(data.configured);
        if (data.user) {
          setWho(data.user.login);
          sync(data.saved);
        } else
          sync(JSON.parse(localStorage.getItem("gitone:garage:v1") || "[]"));
      })
      .catch(() => setMessage("Account sync unavailable"));
    return () => {
      alive = false;
    };
  }, [sync]);
  async function act(action: string) {
    setBusy(true);
    setMessage("");
    try {
      const data = await account(action, {
        name,
        gist:
          gist.trim().split(/[?#]/)[0].split("/").filter(Boolean).pop() || "",
      });
      if (data.proof) setProof(data.proof);
      else window.location.reload();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="driver-login">
      {who ? (
        <div className="garage-tools">
          <strong>GitHub · @{who} · synced garage</strong>
          <button onClick={() => act("logout")}>Sign out</button>
        </div>
      ) : (
        <details>
          <summary>Sign in with GitHub to sync your garage</summary>
          {oauth && (
            <form action="/api/driver" method="get">
              <input type="hidden" name="action" value="login" />
              <button type="submit">Continue with GitHub ↗</button>
            </form>
          )}
          <p>
            Verify your GitHub account with a public gist. Only use a code you
            requested here. No password or access token needed.
          </p>
          {!proof ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void act("challenge");
              }}
            >
              <input
                aria-label="Account username"
                placeholder="Your GitHub handle"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <button disabled={busy}>Get code</button>
            </form>
          ) : (
            <>
              <p>
                Save this exact line in a public{" "}
                <a
                  href="https://gist.github.com/"
                  target="_blank"
                  rel="noreferrer"
                >
                  gist ↗
                </a>{" "}
                named <b>gitone.txt</b>. Expires in 10 minutes. Delete the gist
                after verification.
              </p>
              <code>{proof}</code>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void act("verify");
                }}
              >
                <input
                  aria-label="Gist URL"
                  placeholder="Paste your gist URL"
                  value={gist}
                  required
                  onChange={(e) => setGist(e.target.value)}
                />
                <button disabled={busy}>Verify</button>
              </form>
              <button onClick={() => setProof("")}>Start over</button>
            </>
          )}
        </details>
      )}
      {message && <p role="alert">{message}</p>}
    </div>
  );
}

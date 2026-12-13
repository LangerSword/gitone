"use client";
import { useLinkStatus } from "next/link";
import { createPortal } from "react-dom";
import { LoadingScreen } from "./LoadingScreen";
// Keep loading feedback on navigation without committing a 200 before the
// server knows whether the requested GitHub account exists.
export function RoutePending({ login }: { login: string }) {
  const { pending } = useLinkStatus();
  return pending
    ? createPortal(<LoadingScreen login={login} />, document.body)
    : null;
}

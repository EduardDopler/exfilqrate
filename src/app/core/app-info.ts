/**
 * App identity: name, semantic app version, and integer protocol version
 * (see SI-6, UC-11 BR-001; @see US-050). The app version is injected at
 * build time by `vite.config.ts`'s `define` (`__APP_VERSION__`, sourced
 * from `package.json`) rather than imported here directly, so it works
 * identically across `vite build`, `vite dev`, and `vitest run` without
 * reaching outside Vite's `root` (`src/app`).
 */

import { PROTOCOL_VERSION } from "./protocol";

declare const __APP_VERSION__: string;

/** Placeholder used to prove the Vitest toolchain works end to end (US-005). */
export function getAppName(): string {
  return "exfilqrate";
}

/** The app's semantic version, shown separately from the protocol version
 * in the About/Diagnostics area (SI-6 `SYS-SI6-001`). @see US-050 */
export function getAppVersion(): string {
  return __APP_VERSION__;
}

/** The app's current integer protocol version, shown separately from the
 * app version in the About/Diagnostics area (SI-6 `SYS-SI6-001`).
 * @see US-050 */
export function getProtocolVersion(): number {
  return PROTOCOL_VERSION;
}

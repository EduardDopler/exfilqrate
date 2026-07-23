# exfil*qr*ate

> **Offline-first optical air-gap data transfer using animated QR codes.**

**exfilqrate** transfers files and text from one device to another using only a visual channel: a rapid sequence of on-screen QR codes displayed by a sender and scanned by a receiver camera.

No internet, Wi-Fi, Bluetooth, local network, pairing, or backend servers required.

---

## 🚀 See it in action

🔗 https://EduardDopler.github.io/exfilqrate/

---

## 🌟 Why exfilqrate?

Transferring configuration snippets, credentials, certificates, or files across air-gapped systems or restricted networks is often awkward or impossible without physical media. **exfilqrate** turns any display screen and camera pair into a high-speed, unidirectional data bridge.

### Key Capabilities

* 🔒 **True Air-Gap Security**: Zero network requests, zero sockets, zero telemetry, and zero remote storage. Everything runs locally in browser memory.
* 🌀 **Fountain-Style Erasure Coding**: Frames can be dropped, blurred, skipped, or scanned out of order. Once the receiver collects enough total mathematical symbols, it reconstructs the original payload completely.
* 🕒 **Late-Join Streaming**: Sender streams continuously loop transfer headers and redundant repair symbols. Start scanning at any point during a transmission without needing to restart the sender.
* ✅ **Cryptographic Verification**: Automatic SHA-256 integrity checks guarantee the payload matches the original before enabling copy, save, or download actions.
* 📊 **Live Progress & Visualizations**:
  * **Text Mode**: Real-time partial text preview with missing byte placeholders.
  * **File Mode**: Binary progress grid distinguishing directly scanned symbols from mathematically reconstructed symbols.
  * Real-time decode rate (goodput) and remaining time estimates.
* ⚡ **Performance Calibration**: Choose from **Reliable**, **Balanced**, **Fast**, or **Aggressive** presets (or fine-tune frame rates, QR density, and error correction levels) to match your display, camera, and lighting conditions.
* 📲 **Offline PWA**: Fully functional offline after a one-time browser load or PWA installation.

---

## 💻 Run locally

### Prerequisites

- **Node.js** `^20.19.0` or `>=22.12.0` (matching Vite requirements).
- **pnpm** (see [pnpm.io/installation](https://pnpm.io/installation)).

### Setup

Install project dependencies:

```sh
pnpm install
```

To run end-to-end tests, install Playwright's Chromium browser once:

```sh
pnpm exec playwright install chromium --with-deps
```

---

## 🛠️ Commands

| Command | Purpose |
|---|---|
| `pnpm dev` | Start the Vite development server. |
| `pnpm build` | Build production assets into `dist/`. |
| `pnpm preview` | Preview the production build locally. |
| `pnpm test` | Run unit tests (Vitest). |
| `pnpm test:e2e` | Run end-to-end tests (Playwright). |
| `pnpm lint` | Type-check the project (`tsc --noEmit`). |
| `pnpm format` | Format source files with Prettier. |

---

## 📚 Documentation & Architecture

- 📋 **Product Requirements (PRD)**: [`src/docs/specs/prd.adoc`](src/docs/specs/prd.adoc)
- 🏛️ **Architecture (arc42)**: [`src/docs/arc42/`](src/docs/arc42/)
- 🗺️ **Full Documentation Index**: [`src/docs/index.adoc`](src/docs/index.adoc)

### Regenerating Architecture Documentation (Optional)

Only needed if you edit `src/docs/arc42/chapters/*.adoc` and want to preview the rendered HTML. Requires Java 17 (docToolchain will guide you through installing it via [SDKMAN!](https://sdkman.io/) if missing):

```sh
cd src/docs
./dtcw generateHtml
```

The generated output (`src/docs/build/html5/arc42/arc42.html`) is committed to the repository, so most contributors never need to run this.

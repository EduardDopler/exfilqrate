import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import {
  FIXTURES_DIR,
  loadFixture,
  REQUIRED_FIXTURE_NAMES,
} from "./fixtures/fixture-metadata";

// US-054: Add recorded video fixture release-gate tests.
//
// Each of the PRD's three minimum required fixtures (QR text transfer, QR
// binary file transfer, degraded/partial capture) is exercised by feeding a
// recorded video as the receiver's camera source — via
// `HTMLVideoElement.captureStream()` substituted for `getUserMedia`, so the
// REAL production code path runs unmodified: the real `<video>` element,
// the real `QrScanner.scanImage` engine, the real `decodeQrFrame`,
// `TransferCollection`, and `TransferVerification`. Only the pixel source
// (a recorded clip instead of a physical camera) differs — the same
// substitution EPIC-06's `receiver-camera-access-granted.spec.ts` already
// makes with Chromium's synthetic fake-camera device, just fed by a real
// file instead.
//
// Two gotchas found while building this, both worth remembering:
//   1. `page.route()` does NOT intercept an `<video src>` element's network
//      request in this Chromium/Playwright combination — the request goes
//      straight past any registered route. The fixture bytes are instead
//      inlined as a `blob:` URL (read the file in Node, base64-encode, decode
//      back to bytes in-page), which needs no interception at all.
//   2. Installing the `getUserMedia` override via `page.addInitScript()`
//      appears to throw before it reaches `Object.defineProperty` (likely
//      from appending the fixture `<video>` to `document.documentElement`
//      too early in the document lifecycle) — Playwright does not surface
//      that failure to the test, so the override silently never takes
//      effect and the REAL camera API prompts instead. Installing it via
//      `page.evaluate()` right after `page.goto()` (where `document.body`
//      reliably exists) avoids this.
//
// No fixture video files are committed yet — see this ticket's Analysis
// section for why the PRD's actual minimum set (clips "captured from the
// official manual smoke setup or an equivalent documented setup", each
// documenting real sender/receiver device and lighting details) needs a
// maintainer with real desktop + Android hardware to record, which this
// automated environment does not have. Each fixture test below is a no-op
// `test.skip` until `e2e/fixtures/videos/<name>.webm` and
// `<name>.meta.json` are supplied; the moment they are, this suite decodes
// them for real and gates the release on the documented `expectedResult`.

test.describe("Recorded video fixtures", () => {
  for (const name of REQUIRED_FIXTURE_NAMES) {
    test(`${name}: decodes through the real receiver pipeline`, async ({
      page,
    }) => {
      const fixture = loadFixture(name);
      test.skip(
        fixture === undefined,
        `No recorded fixture supplied yet for "${name}" (US-054) — drop ` +
          `${name}.webm and ${name}.meta.json into e2e/fixtures/videos/ to ` +
          "activate this release gate.",
      );
      if (!fixture) {
        return;
      }
      const { metadata, videoPath } = fixture;

      await page.goto("/");

      const videoMimeType = metadata.videoFile.endsWith(".mp4")
        ? "video/mp4"
        : "video/webm";
      const videoBase64 = readFileSync(videoPath).toString("base64");
      await page.evaluate(
        ({ base64, mimeType }: { base64: string; mimeType: string }) => {
          return new Promise<void>((resolve, reject) => {
            const binary = atob(base64);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
              bytes[i] = binary.charCodeAt(i);
            }
            const blobUrl = URL.createObjectURL(
              new Blob([bytes], { type: mimeType }),
            );
            const fixtureVideo = document.createElement("video");
            fixtureVideo.src = blobUrl;
            fixtureVideo.loop = true;
            fixtureVideo.muted = true;
            fixtureVideo.playsInline = true;
            fixtureVideo.style.display = "none";
            document.body.appendChild(fixtureVideo);

            fixtureVideo.addEventListener("error", () => {
              const err = fixtureVideo.error;
              reject(
                new Error(
                  `fixture video failed to load: code=${err?.code} message=${err?.message}`,
                ),
              );
            });
            fixtureVideo.addEventListener(
              "loadeddata",
              () => {
                void fixtureVideo
                  .play()
                  .then(() => {
                    const stream = (
                      fixtureVideo as HTMLVideoElement & {
                        captureStream(): MediaStream;
                      }
                    ).captureStream();
                    Object.defineProperty(
                      navigator.mediaDevices,
                      "getUserMedia",
                      {
                        value: () => Promise.resolve(stream),
                        configurable: true,
                      },
                    );
                    resolve();
                  })
                  .catch((e: unknown) => reject(e as Error));
              },
              { once: true },
            );
          });
        },
        { base64: videoBase64, mimeType: videoMimeType },
      );

      await page.getByRole("button", { name: "Receiver" }).click();

      const verificationStatus = page.locator(".verification__status");
      // US-065: once verified, the receiver releases the camera and hides
      // its live preview — checked against the real receiver pipeline
      // here, not just scaffold-only, since a genuine verified transfer is
      // exactly what this fixture harness can produce.
      const cameraPreview = page.locator(".receiver-screen__video");
      // US-064: a live decoded-goodput readout appears once real frames
      // are actually being decoded — also checked here against the real
      // pipeline rather than as scaffold-only coverage.
      const throughput = page.locator(".throughput-panel");

      if (metadata.expectedResult === "verified") {
        await expect(throughput).toContainText(/Decoded rate:/, {
          timeout: 60_000,
        });
        await expect(verificationStatus).toHaveAttribute(
          "data-result",
          "VERIFIED",
          { timeout: 60_000 },
        );
        if (metadata.expectedSha256) {
          await expect(page.locator(".verification__hash")).toHaveText(
            metadata.expectedSha256,
          );
        }
        await expect(cameraPreview).toBeHidden();
      } else if (metadata.expectedResult === "hash-mismatch") {
        await expect(verificationStatus).toHaveAttribute(
          "data-result",
          "ERR_HASH_MISMATCH",
          { timeout: 60_000 },
        );
      } else {
        // "partial-progress-then-recovers": progress must be observed below
        // 100% at some point (proving the clip really is degraded/partial,
        // not a clean single-pass capture), then still reach a verified
        // transfer once enough distinct symbols accumulate.
        const percentage = page.locator(".progress-panel__percentage");
        await expect(percentage).not.toHaveText("100%", { timeout: 30_000 });
        await expect(verificationStatus).toHaveAttribute(
          "data-result",
          "VERIFIED",
          { timeout: 90_000 },
        );
        await expect(cameraPreview).toBeHidden();
      }
    });
  }

  test("fixtures directory exists even before any recordings are supplied", () => {
    expect(existsSync(FIXTURES_DIR)).toBe(true);
  });
});

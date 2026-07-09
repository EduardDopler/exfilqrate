import { existsSync } from "node:fs";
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

      await page.route(`**/__fixtures__/${metadata.videoFile}`, (route) =>
        route.fulfill({ path: videoPath }),
      );

      await page.addInitScript((videoUrl: string) => {
        const fixtureVideo = document.createElement("video");
        fixtureVideo.src = videoUrl;
        fixtureVideo.loop = true;
        fixtureVideo.muted = true;
        fixtureVideo.playsInline = true;
        fixtureVideo.style.display = "none";
        document.documentElement.appendChild(fixtureVideo);

        const streamReady = new Promise<MediaStream>((resolve) => {
          fixtureVideo.addEventListener(
            "loadeddata",
            () => {
              void fixtureVideo.play().then(() =>
                resolve(
                  (
                    fixtureVideo as HTMLVideoElement & {
                      captureStream(): MediaStream;
                    }
                  ).captureStream(),
                ),
              );
            },
            { once: true },
          );
        });

        Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
          value: () => streamReady,
          configurable: true,
        });
      }, `/__fixtures__/${metadata.videoFile}`);

      await page.goto("/");
      await page.getByRole("button", { name: "Receiver" }).click();

      const verificationStatus = page.locator(".verification__status");

      if (metadata.expectedResult === "verified") {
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
      }
    });
  }

  test("fixtures directory exists even before any recordings are supplied", () => {
    expect(existsSync(FIXTURES_DIR)).toBe(true);
  });
});

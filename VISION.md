# Vision: exfilqrate

## Summary

exfilqrate is a web service for transferring data from one device to another
using only a visual channel — a rapid sequence of on-screen barcodes read by a
camera. It needs no network path between the two devices, no pairing, and no
back-channel of any kind. This makes it usable across air gaps and through
firewalls that block conventional data exchange.

## Core Idea

The sending device turns text or a file into a continuous stream of barcodes and
displays them on screen as fast as it can render them. The receiving device
points its camera at the screen and decodes the stream until it has enough data
to reconstruct the payload. Data flows in one direction only: screen to camera.
The user should be able to pick between sending or receiving operation mode.

## User Flow

### Sender (desktop browser)

1. The user opens the web app and either types text into a field or selects a
   file.
2. Before transmission the app reads the payload, derives its metadata, and
   displays it for the user to review: for text, the character count; for a
   file, the file name, size, and MIME type. For any payload it computes and
   shows a SHA-256 hash and assigns the transfer a unique transfer ID. When the
   file is an image, it also shows a thumbnail preview so the user can confirm
   the content at a glance.
3. The user picks a barcode format and, optionally, an error-correction level
   and a transmission speed (see Settings).
4. The app begins displaying the barcode stream immediately and continuously.
   No session must be arranged in advance and no link is shared.
5. At any time the user can abort the stream and restart it — for example, after
   lowering the transmission speed because the receiver reported trouble. A
   restart issues a new transfer ID so the receiver can cleanly discard any
   stale partial data.

### Receiver (mobile browser)

1. The user opens the same web app on a mobile device and grants camera access.
2. The user points the camera at the sender's screen.
3. The first barcodes the receiver decodes carry a header describing the
   transfer: transfer ID, payload type, size, file name (if any), the total
   number of data symbols required, and the expected SHA-256 hash. The receiver
   displays this summary so the user can confirm what is about to be received.
4. Decoding proceeds automatically. A progress bar shows the percentage complete
   and an estimated time remaining, derived from the measured decode rate.
5. When enough symbols have been collected, the receiver reconstructs the
   payload, computes its SHA-256 hash, and compares it against the expected hash
   from the header. On a match it shows a success message and presents the
   payload for delivery (see Delivery and Storage); on a mismatch it reports the
   failure.
6. At any time the user can abort the reception. If the transfer stalls or
   becomes unrecoverable, the receiver surfaces an error and the user can abort
   and ask the sender to restart (see Failure Detection and Recovery).

## Communication Model

The transfer is strictly one-way and requires no acknowledgment from the
receiver. This is achieved with rateless erasure coding (fountain codes, e.g.
RaptorQ / LT codes):

- The sender splits the payload into source blocks and emits an endless stream
  of encoded symbols, looping and generating fresh combinations as needed.
- Each barcode frame carries one or more encoded symbols plus a small header
  (transfer ID, sequence marker, block identifiers, and a checksum).
- The receiver collects any sufficiently large subset of symbols — typically a
  small percentage more than the raw payload size — and reconstructs the whole.
- Dropped, blurred, or missed frames are irrelevant. The receiver simply keeps
  reading until it has enough. There is no need to detect loss, request
  retransmission, or synchronize the two devices.

Because there is no back-channel, the sender never needs a microphone, network
connection, or any signal from the receiver. This is the central design
principle: the barcode stream is the only channel.

## Failure Detection and Recovery

Because frame loss alone never makes a fountain-coded transfer impossible,
the receiver does not try to prove impossibility. Instead it watches for
conditions under which continuing is futile and, on detecting one, shows an
error that explains the cause and lets the user keep waiting or abort:

- **Stall** — the number of symbols still needed stops decreasing for a timeout
  window, meaning the camera is only capturing duplicate or unreadable frames.
- **Negative progress** — the estimated time remaining trends upward rather than
  downward, indicating goodput has effectively dropped to zero.
- **Decode-rate collapse** — successful decodes per second fall below a usable
  threshold, typically caused by distance, glare, or motion blur.
- **Transfer-identity change** — frames begin arriving with a transfer ID that
  differs from the one in progress, which means the sender restarted; the
  receiver discards the stale partial data and begins the new transfer.
- **Header or parameter mismatch** — the header is unreadable, or the stream's
  format or version does not match the receiver's configuration.

Recovery is a manual, two-sided loop consistent with the one-way design: the
receiver reports the problem, and the user restarts the stream on the sender —
often after lowering the transmission speed or improving the camera position.

## Barcode Formats

The user chooses one of two formats to match the payload:

- **QR code** — best for small payloads such as short text, credentials, or
  configuration snippets. Widely supported and highly reliable to decode.
- **JAB code (colored barcode)** — best for larger payloads. Its use of color
  encodes several times more data per frame than a monochrome QR code,
  increasing throughput at the cost of somewhat more demanding decoding
  conditions (better lighting and a steadier camera).

## Settings

- **Barcode format**: QR (small payloads) or JAB (larger payloads).
- **Error-correction level**: Auto (default), or a manual level from low to
  high. Because lost frames are already handled by the fountain-coding layer,
  this setting governs resilience against *partial* corruption of an individual
  frame (glare, reflections, obstructions). Lower levels pack more payload per
  frame for higher speed in good conditions; higher levels trade throughput for
  robustness in poor conditions. Auto selects a level based on the chosen format
  and payload size.
- **Transmission speed**: the rate at which the sender advances through frames.
  Frame rate is the dominant reliability lever: higher speeds maximize
  throughput but demand ideal conditions, while lower speeds give the camera
  time to focus and expose each frame, raising the decode success rate. Because
  the sender receives no feedback from the receiver, this is a manual control
  the user lowers when the receiver reports stalls or poor decoding.

Note that the format, ECC, and transmission-speed values can be populated from a
calibration result.

## Integrity and Feedback

- The full payload is hashed with SHA-256 on the sender, the hash is carried in
  the header, and the receiver verifies it after reconstruction. A transfer is
  only reported successful when the hashes match.
- Throughout the transfer the receiver shows live progress: percentage complete
  and estimated time remaining, based on the observed symbol-decode rate.

## Delivery and Storage

Once the receiver has verified the payload hash, it makes the data available for
the user to keep. The options depend on the payload type and MIME type carried
in the header:

- **Text** — the receiver immediately displays the text in a read-only text box
  so the user can see it at once. A copy button places the full content on the
  clipboard. The user may also save the text to the file system as a file, using
  the same save flow as for other payloads.
- **Image** — a payload whose MIME type is an image is displayed directly on the
  receiving device, just like text. A copy button places the image on the
  clipboard, and the user may also save it to the file system, pre-filled with
  the original file name from the sender.
- **Other file** — the receiver offers to save the data to the local file
  system, pre-filled with the original file name from the sender. Where the
  browser supports a save-file picker the user chooses the location directly;
  otherwise the file is delivered as a standard download using the original
  name.

Delivery happens entirely on the receiving device; no data leaves it. The saved
file name and, for text and images, the on-screen content and clipboard copy all
derive from the verified payload, so what the user keeps is exactly what passed
the hash check.

## Progress Visualization (optional)

Beyond the progress bar, the receiver can render the live state of the transfer,
which is possible because the systematic property of the coding (RaptorQ) lets
directly received source symbols be placed immediately, out of order:

- **Text** — the text box fills in as source symbols arrive, showing placeholders
  for byte ranges not yet received. Gaps close as later frames and end-stage
  repair symbols resolve, so the text visibly materializes in place.
- **Binary** — a grid of cells, one per source symbol, starts grey and turns
  green as symbols are received directly, in whatever order they arrive.
  Optionally, cells reconstructed from repair symbols at the end are shown in a
  distinct color, making the final gap-filling visible.

This visualization is presentational only; it renders state the receiver already
tracks and does not affect the transfer. Where the payload is a single block or a
non-systematic fallback is in use, the receiver degrades gracefully to the
progress bar alone.

## Calibration Mode (optional)

Before a transfer, the user may run calibration to discover the fastest reliable
configuration for the specific pair of devices and conditions at hand. Because
optimal frame rate, density, and error correction vary widely with camera
quality, screen, lighting, distance, and processing speed, calibration replaces
manual trial and error with a measured recommendation.

Calibration preserves the one-way design. The sender plays a fixed, pre-scripted
training sequence in which every frame is self-describing: it embeds the barcode
format, density, error-correction level, and a frame index, together with known
content the receiver can verify for correctness. No feedback to the sender is
required; the receiver simply bins each observed frame by its embedded
parameters.

For each configuration the receiver measures the correct-decode rate and the
resulting effective goodput — the product of payload bytes per frame and correct
decodes per second. It then recommends the configuration with the highest
goodput above a reliability floor, chosen slightly below the point of breakdown
to leave headroom. The receiver displays this recommendation to the user, who
enters the values on the sender. This single human-carried result is the only
information that crosses back, keeping the barcode stream the sole channel.

Calibration is offered in a quick coarse mode and a thorough mode. Because
conditions can change after calibration, its result is a starting point rather
than a guarantee, and the runtime failure detection still applies; the user may
re-run calibration at any time.

## Non-Goals and Constraints

- No direct data exchange between the devices (no network, Bluetooth, or audio
  link) is used or required. The visual channel is the sole medium.
- No pairing step, shared URL, or session identifier is exchanged out of band.
  Everything the receiver needs to interpret the stream arrives in the stream
  itself.
- Realistic throughput is modest — well suited to text, credentials, keys, and
  small-to-medium files; large files are supported but take proportionally
  longer and require the user to hold the camera steady on the screen.
- The service ships as a web application requiring a camera-capable device and a
  browser with camera access over HTTPS.
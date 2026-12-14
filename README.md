# Okimochi

Okimochi collects nonverbal feedback about an experience, with optional written notes and speech transcripts. A person can use a game, read a story, listen to music, watch a film or try a product without seeing a running interpretation of their feelings. The experience being studied is the **target**. It can run independently of Okimochi.

**Capture** collects optional cues and neutral timestamps. **Review** lets the participant or a developer examine a finished session. **Connect** explains how to send scene and object identifiers or attach a timeline. A team can work entirely from a participant’s exported JSON report.

Review connects three aspects of each moment.

- **Inside** is what the person feels, such as frustration, curiosity or joy.
- **Outside** is a brief account of how the experience relates to what the person wants, expects or cares about.
- **Possible response** describes an inclination such as seeking safety, trying again or stopping when a need is met. The action someone actually took stays in the evidence.

For example, “I am frustrated” could mean “Something is getting in the way of what I want to do” or “This feels unfair to me.” Going the other way, a blocked goal could feel frustrating, confusing or angering. An interaction such as three nearby clicks is separate evidence. It does not establish what the person felt or why.

## Try it locally

With [Risp](https://github.com/moritayasuaki/risp) and a recent Rust toolchain including Cargo available, run this in the project directory.

```sh
risp tasks serve
```

Open [Capture](http://127.0.0.1:4280/) or [the embedded widget demo](http://127.0.0.1:4280/example.html). The browser build, font, inference runtime and models are bundled. No npm, API key or cloud service is needed. The first run uses Cargo to build the loopback server and may fetch the dependencies pinned in `scripts/native/Cargo.lock`. Subsequent runs can use the local cache.

### Try one complete development loop

1. Open the [Trailfinder sample](http://127.0.0.1:4280/#trailfinder), start a session and try to find a trail shorter than 4 km. Mark the moment where something stands out. All sensors can be off.
2. Stop and choose **Quick review**. The participant can choose Preserve, Improve or Unsure, skip the question or open the detailed feeling and relationship editor. A choice saves and advances. Marks, notes and transcribed moments come first. For local media, replay a short interval around a mark while the original file is still loaded.
3. Select **Create AI task**. Check the goal, target, revision, scope, acceptance check and evidence. For this sample these fields are prefilled. **Copy for AI** copies the preview for your coding assistant. **Task JSON** downloads a structured brief. **BDD .feature** saves a draft Given/When/Then scenario for the target team. It uses the goal, scope, revision and acceptance check and omits raw notes and transcripts. Developers can bind those steps to the target’s tests. Both keep a local task. **Save task** works without sending or copying anything.
4. Try **Trailfinder v2** on the task page. This bundled sample change puts distances on the trail buttons. Prepare the retest, start a new session and try the original task again.
5. Stop, choose **Record retest outcome** and answer the questions about task completion, ease, remaining difficulty and anything lost. The task in **Review** shows the human result. Open its AI preview for a follow-up brief with the change and retest evidence.

### Use your own product

- **Participant.** Use any capture mode. Keep background recording off unless you intend to switch tabs. If Companion stops when hidden, the return screen explains why and offers a fresh start or review. Enabling background capture is a per-session choice.
- **Reviewer.** In **Review**, filter by scene, object, action or other context. Check individual rows to narrow the current set. The count, scoped prompt and **Create AI task** follow this selection. **Full report JSON** deliberately covers the entire session, including its timeline. Check the scope before sharing.
- **Imported submissions.** Newly imported reports are read-only. Open a moment to save a separate developer hypothesis, named author and proposal. These appear only in the corresponding development task, never in participant exports. Participants can choose **Correct my own feedback in a copy** to create a separate editable version. This is a local distinction without identity verification. Older stored reports that predate this feature have no reliable import marker.
- **Development.** Copy or download the selected task to the tool where you work on the target. The `okimochi.task` v1 handoff has a stable task ID, target, revision, goal, scope, selected evidence with timestamps and attribution, acceptance check, prior human retests, draft Gherkin and prompt. It is separate from the importable v2 participant report. Each preview starts with notes and transcripts excluded. Sharing permission and quote copies are never saved with the task. Enter only information you want to share in the developer fields.
- **Retest.** Open the saved task, choose **Record change & retest**, enter the actual new revision and describe the change. Use Companion with the same target, pair it with the revised app, or open the updated file. Select inputs and start explicitly. On Stop, answer the retest questions. For unpaired products, verify the match manually. A conflicting target, revision or confirmed scene/object prevents verification. Missing answers or an easier but incomplete task cannot establish improvement.
- **Storage.** Tasks, annotations and retest links stay in this browser. Deleting a baseline removes its tasks and links. A retest session remains a separate record. Use Task JSON to keep the current development brief and retest outcomes outside this browser. Okimochi never sends them to an AI service or edits an external product automatically.

### Choose a target

| Mode | When to use it | Available context |
| --- | --- | --- |
| [Companion](http://127.0.0.1:4280/#companion) | Any game, site, product, performance or other experience running separately | Session clock, optional camera and voice, manual marks and notes, optional local pairing and optional system-wide input on the same Mac |
| Open a file | Local video, audio, image or plain text story, including Markdown shown as text | Local preview activity and playback time for music and video |
| Samples | Try the included film or Trailfinder website | Preview activity, playback time or named areas |
| Embedded widget | A site or browser game where the team wants to measure interaction directly | Opted-in activity in that document, optional scene and object IDs and media time |

### Run a session

1. Choose a mode in **Capture**. For Companion, select the experience type and optionally enter a public name. Use another window or a second device for the target. On the same Mac, you can opt into system-wide pointer position, speed and key counts. Companion does not inspect another app’s content.
2. Choose inputs and select **Start session**. Camera and microphone are off by default. With all inputs off, you can still mark times, write notes or wait until the end to give feedback. A local player waits for device permissions and model startup before playing.
3. Focus on the target. **Mark moment** saves a timestamp without asking for an emotion. The session bar shows only neutral controls and device availability. No running interpretations or prompts appear.
4. Choose **Stop**. Local movies and music also end the session when playback finishes. Select **Done** to leave the report for later or **Open review** to inspect it. If the session was empty, **Add feedback** offers a voluntary reflection.
5. In [Review](http://127.0.0.1:4280/#sessions), filter the timeline by feeling, relationship, layer, quality, scene, object or action. **Marked only** finds your bookmarks. Choose a moment to write a note or review its suggestions. A question mark means an interpretation is uncertain. The AI prompt is generated locally. Copy it to use with a model of your choice.
6. Download a report as JSON to share it. A developer can import it on a separate device and combine sessions from the same target. A report can contain sensitive information, including file names and derived cues. Review it before sharing.

Switching tabs ends capture by default. Only Companion offers **Continue when I switch tabs**. The choice resets after each session. With this enabled, selected camera and microphone inputs can stay active until you stop or leave the page. A browser may suspend input processing in the background. Keep the capture window visible for consistent timing. The loopback preview runs on the computer serving it. To use another capture device, serve the app there or host the static files over HTTPS.

### Add written feedback

Select **Add note** in the active session bar. The note uses the time you open the editor, even if the target changes while you type. **Save note** bookmarks that moment and hides the text until review. Enter adds a line. Command + Enter or Ctrl + Enter saves. **Cancel**, Escape and ending the session discard an unsaved draft.

You can also write after the experience. In **Review**, choose any moment and type in **Your note**. If there are no moments, choose **Add feedback** after stopping. A note can stand alone. You can leave the feeling, relationship and action open. Use **Clear** and **Save moment** to remove a note while keeping the moment.

**Written notes** offers a timestamped text download. Notes stay in the local report or in the widget’s memory. Check **Include notes in the AI prompt and shared report** during review to include them in the prompt, a JSON export or **Send to site**. You can share notes and transcripts independently. Reopening a report resets both choices.

Only text you enter into Okimochi’s note field becomes written feedback. The activity sensors never collect text from the target. Optional system-wide keyboard frequency on Mac can count key presses made while writing a note. For feedback on an unfamiliar site, use Companion in a separate window to keep the editor outside that site.

### Add spoken feedback

Turn on **Voice transcript** in Capture or the embedded widget. Choose English, Japanese, Spanish, French, German, Italian, Portuguese, Korean or Chinese. Transcription is off by default for each session. You can enable it independently of **Voice tone**. When both are on, they share the same microphone.

The browser loads about 42 MB of bundled [Whisper Tiny files](public/NOTICES.md) when you enable transcription. Speech recognition runs locally. Audio is discarded after processing. Use headphones and get permission from people nearby, since their voices or a soundtrack may also be transcribed.

Speak during the experience. No words appear while capture is active. After **Stop**, open **Review** to check the text alongside your moments. A phrase appears at its approximate midpoint on the session clock. Phrases in one moment are grouped together. The words provide context and do not determine feelings, relationships or actions.

- Use **Edit** to correct mistakes or remove a phrase. **Remove all** deletes the transcript from this report while keeping the other feedback.
- **Download text** saves a timestamped text file to your device.
- The standalone app saves text with the local report. The widget keeps it in memory. To include the words in a JSON download, a copied AI prompt or **Send to site**, check **Include transcript in the AI prompt and shared report** during review. This choice resets when the review reopens.

## Link feelings to a target

The [target protocol v1 guide](public/protocol.html) is available in [Connect](http://127.0.0.1:4280/protocol.html). A target can identify a scene, an object, a playback position or any combination. Okimochi accepts three kinds of input.

- **Website or browser game**. Open the [Trailfinder demo](http://127.0.0.1:4280/example.html), enable scene and object IDs, start feedback and choose a trail. Mark a moment and stop. The widget receives versioned `okimochi:context` events only between `okimochi:ready` and `okimochi:closed` with consent.
- **Local app or game**. Enable **Pair with a local app** in Companion. An app on the same computer can use the one-session code to publish context to `POST /context/publish`. To try the [Risp publisher](examples/publish.risp), run `risp examples/publish.risp bridge gate` and enter the pairing code. Only an acknowledgement goes back. Use this feature only with trusted local programs.
- **Independent target**. Open a report and select **Attach timeline**. Match a session using milliseconds from the start of capture or use playback time for a film or song. Try the [sample media timeline](public/evening-drift.json) with the Evening Drift film. The target needs no integration for this path.

During review, a single overlapping event is a possible link. If multiple events overlap, choose one or leave it open. Select **None of these** to decline a link. **Preserve** and **Improve** are optional decisions for the confirmed part or, without a confirmed link, for the moment. The decision is independent of the feeling. Someone might want to preserve a frightening encounter in a game.

Exported reports include the complete accepted timeline and exact observation times. Inspect the timeline before sharing. Only use non-identifying public IDs. The guide describes ID restrictions, clear events, both clocks and report fields.

## Mac inputs in Companion

Run `risp tasks serve` on the Mac running the target and open [Companion](http://127.0.0.1:4280/#companion). Use the local preview server bundled with this project. Static hosting, the embedded widget and another device have no access to this Mac’s input helper. No target code changes, browser extension, npm packages or persistent installation are needed.

1. Choose **Mouse position & speed**, **Keyboard frequency** or both. These switches are off by default and reset after each session. The camera and microphone are independent.
2. If you plan to leave the tab, explicitly enable **Continue when I switch tabs**. Start the session and use the target. The status indicator identifies active Mac inputs. Results stay out of view.
3. Select **Stop** before closing the page to include the final interval. Choose **Open review** and scroll to **Mac activity** to see display positions, motion speed in points per second and key presses per second. Results are also included in JSON exports.

**Scope matters.** Activity includes every app in the current Mac session, including switching windows, using Okimochi controls and typing in sensitive fields. Pause your work and stop the session before entering private information. The helper cannot attribute activity to a specific app or control. It reads no window titles, screen contents, key identities or text. The optional website widget remains useful for named controls and click counts.

- The [local helper](scripts/native/activity.rs) samples the pointer about 20 times a second. It retains the last point to measure distance, discards intermediate positions and avoids jumps between displays. Each completed window records a session-local display number and its final X and Y percentages, measured from the top left. Speed is an estimate. Games that lock or recenter the pointer may give misleading results.
- Keyboard frequency uses differences in [Apple’s Core Graphics key-down counter](https://developer.apple.com/documentation/coregraphics/cgeventsource/counterforeventtype%28_%3Aeventtype%3A%29) at window boundaries. The count can omit modifier keys and some media keys. No keyboard event hook is installed.
- Ordinary windows last about three seconds. Marks and Stop close a window early. Risp calculates rates using the actual elapsed milliseconds. Browser throttling can lengthen the windows. No feeling is inferred from position, movement speed or key counts alone.
- The [preview server](scripts/native/server.rs) binds to loopback, checks the browser origin and accepts one active Mac session at a time. It stops sampling on Stop. If the browser disappears, an inactivity timeout releases the sampler after 12 seconds, or 75 seconds with background capture enabled. Keep the page visible for predictable timing. The helper stores no report on disk.
- Mac windows identify the selected streams with `macMouse` and `macKeys`. Position uses `screen`, `xPct` and `yPct`. The report stores `distance` in display points, `keys` as an interval count, `ms` as elapsed milliseconds and `speed` and `pace` as the corresponding rates. The browser preview’s ordinary pointer measurements use CSS pixels.

## Explore feelings

The [Risp hierarchy](src/hierarchy.risp) groups 31 feelings by the relationship each can express. The four layers can overlap. They describe the scope of an interaction and carry no ranking of people, species or experiences. Neutral stays available separately. An unclear cue leaves the feeling open.

| Layer | A question to ask | Example | Possible response |
| --- | --- | --- | --- |
| Protection | What feels at risk? | Angry when a boundary is crossed | Push back or set a limit |
| Regulation | Do I have what I need? | Satisfied when I have enough | Stop asking for more |
| Connection and care | Who or what matters to me? | Mercy when I could impose a penalty | Spare someone harm |
| Exploration and understanding | What can I discover? | Curious when a detail draws me in | Look more closely |

In the review editor, use **Browse layers** to change a feeling or **Add a feeling** to include another one. Switch between the feeling buttons to review each relationship separately. Only **Save moment** applies these edits.

Pleasantness belongs to the entire moment. Pick **Pleasant**, **Unpleasant** or **Both**, or leave the choice blank. Tap a selected option again to clear it. A scary scene can feel pleasant and evoke both fear and curiosity. The question for the filmmaker is whether the viewer welcomed the tension. A satisfied visitor who leaves a website may have found a good stopping point.

## How interpretation works

[The Risp catalog](src/relations.risp) contains 32 relationship summaries and the feelings each can accompany. It is a collection of editable hypotheses. The forward and reverse lookups use the same entries. A feeling has a default relationship and each relationship lists possible feelings. Love, mercy, compassion, trust and gratitude require the person to choose the feeling. Sensor cues alone never assign pleasantness or extra feelings. For a film, artwork, story or piece of music, sadness can reflect personal connection. Do not assume that a strong or unpleasant feeling means a work failed.

[The Risp engine](src/engine.risp) interprets each moment. It can start from an observed cue, a relationship the participant chose or a feeling the participant chose. A selection on one side never confirms the other side. The widget distinguishes a reported choice, a tentative suggestion, mixed cues and a side the person left open. It preserves independent choices even if they are an unexpected pair.

- While active, the browser summarizes signals in three-second windows. A mark closes a window immediately. Only after the session stops does the browser pass the observations to the Risp interpreter for relationship and feeling suggestions. A timestamp identifies the media position or session time. A recent interaction area can remain relevant for up to five seconds.
- A facial cue requires at least two matching samples and a majority in the window. Multiple faces, unclear expressions and weak signals are skipped. A neutral expression or even tone alone supplies no specific feeling. Opposing cues such as a smile and tense voice can be left unresolved.
- The voice tone model uses short speech windows. It was trained on acted English speech. Use headphones to reduce interference. Sound filtering cannot distinguish every speaker, soundtrack or background noise. Treat all interpretations as fallible.
- On websites, three clicks within 25 pixels in one second can suggest an obstacle. In a game, even rapid repeated taps can be part of normal play. Only the web context applies these friction rules. Repeated returns between coarse pointer areas together with typing or clicks can suggest uncertainty. Speed alone says nothing about emotion. In the preview and embedded widget, pointer pace and typing pace use CSS pixels and key presses per second with a minimum denominator of one second.
- With pointer activity enabled, moving playback back at least a second can suggest another look. Curiosity, confusion and a personal connection are possibilities. On a website or artwork, a pointer remaining in an area for three seconds produces one pause cue. The pointer can rest while the person is looking elsewhere. A pause alone leaves the feeling open.
- The report contains coarse areas, any opted-in Mac activity, counts, derived cue labels, timing, the source name, participant choices, suggested interpretations, written notes and optional spoken feedback. Audio, video, raw pointer paths and text typed in the target are excluded. Standalone capture keeps the latest 50 ordinary sessions plus sessions with active development tasks, subject to browser capacity. Delete individual reports under Review. The embedded widget keeps reports in memory until sent, discarded or unloaded.
- Earlier numerical reports can be opened. Explicit taps retain their original labels. Scalar model estimates cannot recover the original feeling and are left open. The previous numerical calculator remains isolated in [src/ratings.risp](src/ratings.risp) for compatibility. It is not part of the widget or the live engine.

## Embed on your site

Serve the contents of `public/` under `/okimochi/` on the same origin over HTTPS or localhost. Include the module near the end of the page.

```html
<section data-okimochi-area="Checkout">
  <button>Continue</button>
</section>
<script type="module" src="/okimochi/embed.js"></script>
```

Choose static, non-identifying labels for `data-okimochi-area`. Without a label, the widget can use a 3×3 region. Mark sensitive containers with `data-okimochi-private` to exclude their interaction events. Password, card-autocomplete and one-time-code fields are skipped. The widget sees only its own document. Add `data-okimochi-video` to a video element or `data-okimochi-audio` to an audio element to use its playback clock. Without either, the default kind is `web`. You can declare the target on the module script.

```html
<script type="module" src="/okimochi/embed.js"
        data-okimochi-kind="game" data-okimochi-name="Level 4"></script>
```

The visitor chooses inputs and starts the widget. Stop ends all capture. Review opens only on request. They can then review each moment, change either side, discard the report, download JSON or select **Send to site**. Only Send to site and an explicit retry dispatch an approved report to the host page. The [demo](public/example.html) shows a local receiver. There is no central database.

Implement `acceptOnce` in your application. Persist `event.detail` unchanged using `event.deliveryId` to deduplicate retries. Acknowledge both a successful first acceptance and a previously accepted ID. On failure, leave the widget unconfirmed so the participant can download, discard or retry.

```js
window.addEventListener('okimochi:report', async event => {
  await acceptOnce(event.deliveryId, event.detail)
  event.acknowledge()
})
```

## Native Risp stream

Run `risp okimochi.risp` for one JSON input and one JSON response per line. Use one process per session. Each input describes a new moment. The results include both sides, their origins, the cues, a review question, the prompt and rolling activity counts.

```sh
printf '%s\n' \
  '{"kind":"web","where":"Checkout","ms":3000,"clicks":3,"cluster":3}' \
  '{"kind":"web","where":"Checkout","relation":"discovery"}' \
  '{"kind":"movie","where":"00:19","feeling":"Sad"}' \
  '{"kind":"art","where":"center","expression":"Smiling","tone":"Tense tone"}' \
  | risp okimochi.risp
```

Pass `{"mode":"hierarchy"}` to get the ordered layers. Each has an ID, title, question and entries containing a feeling, default relationship ID and possible response (`tendency`). Pass `{"mode":"catalog"}` to look up the relationship summaries and reverse suggestions.

For example, send this line to describe one moment in a movie.

```json
{"kind":"movie","where":"00:19","feeling":"Afraid","quality":"pleasant","additional":[{"feeling":"Curious","relation":"discovery"}]}
```

The primary pair retains its original fields and adds `layer` and `tendency`. Each entry in the output `additional` array has its own emotion, relationship, origins, layer, tendency and review question. Extra feelings come from explicit choices and receive no sensor inferences. The optional `quality` accepts `pleasant`, `unpleasant` or `both`. Missing quality is returned as an empty string. Browser reports keep version 2 with additive fields. Import reconstructs suggestions from the original choices and cues.

Use `rewinds` for the number of backward seeks in a window and `dwell` for a pointer pause in milliseconds. The browser emits only the three-second threshold for a pause. Set `marked` to true for a neutral bookmark. Use `kind` values `web`, `game`, `movie`, `music`, `story`, `art` or `other`. Browser reports use `capture` to distinguish `companion`, `local`, `sample` and `embed` independently of the target kind. Use a safe context label for `where`. Optional fields include `expression`, `tone`, `feeling`, `relation`, `ms`, `distance`, `keys`, `clicks`, `cluster` and `returns`. Use `"none"` to leave either side open. Only send aggregate inputs and static labels.

When calling the Risp engine directly, pass a resolved `context` object with `target`, optional `revision`, and any `scene`, `object` or `positionMs`. Use `contextSource` of `timing`, `confirmed`, `ambiguous` or `declined`, and optionally an explicit `action` of `preserve` or `improve`. The browser adapter handles time matching, input validation and selection before calling Risp.

## Behavior-driven development

The executable examples are in Risp. Each Given/When/Then scenario has a unique `@test-…` tag naming its example. The runner checks the structure and links before executing the corresponding Risp suites. It does not execute arbitrary English steps.

| Behavior | Scenarios | Risp checks |
| --- | --- | --- |
| Preserve approved feedback and confirm delivery | [Delivery](features/delivery.feature) | [Widget](integration/delivery.risp) |
| Recover from interruptions and replay a mark | [Continuity](features/continuity.feature) | [Capture](integration/continuity.risp) |
| Confirm a decision without a long questionnaire | [Quick review](features/quick.feature) | [Studio and widget](integration/quick.risp) |
| Separate authors, select evidence and repeat the goal | [Iteration](features/iteration.feature) | [Handoff](integration/handoff.risp), [retest](integration/retest.risp), [rules](tests/iteration.risp) |

```sh
risp tasks bdd-list
risp tasks bdd
```

## Build and verify

```sh
risp tasks test
risp tasks build
risp effects src/engine.risp evaluate
shasum -a 256 -c assets.sha256
```

`risp tasks test` runs the [engine tests](tests/) and [integration tests](integration/) through `risp test`. Each case and its expectations are written in Risp. The integration runner starts its own loopback server on an ephemeral port. It uses synthetic display positions, keyboard counts and audio. Speech tests exercise the bundled recognizer on silence and use a simulated recognizer for repeatable editing and sharing checks. No real device input or existing browser profile is used.

The full suite requires Chrome on macOS or Linux. Set `OKIMOCHI_CHROME` to the executable path if Chrome is outside its default location. The [native helper](scripts/native/) supplies HTTP, Core Graphics and a private browser connection. The [test helpers](support/) pass observations to Risp for assertions.

For the core suite alone, use `risp tasks test-core` or `risp test tests`. This path needs only Risp. To run one integration file, use `cargo run --locked --manifest-path scripts/native/Cargo.toml -- test integration/protocol.risp`.

The browser runs the same pure Risp function as the CLI. The build uses `risp emit`, a Rust UTF-8 buffer adapter and `rustc` with the `wasm32-unknown-unknown` target. The build checks the expected Risp compiler entry signature. Capture and the widget share the sensor pipeline and review editor. The model worker uses locally hosted ONNX Runtime Web. Use a browser with WebAssembly SIMD, OffscreenCanvas, AudioWorklet and media permissions. Manual feedback remains available if device access fails. See [third-party notices](public/NOTICES.md).

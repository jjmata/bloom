# Bloom

Walk through a crescent of flowers, step up to the mic and look out over a full arena. Bloom runs in a WebGL 2 browser, with an optional WebXR mode for headsets.

![The view from the microphone, with the lyrics monitor beside the flower runway](docs/monitor.png)

## Try it

1. Download [index.html](https://github.com/jjmata/bloom/raw/refs/heads/main/index.html) and open the saved file in your browser. The stage runs offline.
2. Start at low volume. Press **2** to stand at the mic and allow microphone access if asked. Use **[** and **]** to step through the sample lines on the monitor.
3. Open **Desk → Stage monitor** to paste your own lyrics or import a text file. The white line is the current cue. The pink line comes next.
4. Open **Mic** to adjust **PA level**, **Arena echo** and **Echo delay**. Your voice plays locally. Bloom never records or uploads it.

**Desk → Listen** loads an official Spotify or Apple Music player from a shared song, album or playlist link. Loading a player stops the mic and audience sound. Leaving Listen closes the player. For a performance, play music separately and advance your cues manually. The player requires an internet connection and may offer only a preview.

## Stage microphone

Enter VR or choose **On stage**, **Runway** or **Desk → Go to mic** to start singing. The mic starts automatically. Allow browser access if prompted. If access is blocked, you can still explore the stage. Check site permissions and select **On stage** to retry. Opening **Mic** only shows the mixer.

The **left grip** cycles through five heights. The stand starts at full height and drops 6 inches (15.24 cm) per squeeze, down to 24 inches below the top. The fifth squeeze returns it to full height. The phone, LED ring and voice pickup move together.

Squeeze the **right grip** to mute or unmute. On desktop use **Mute** beside the mic settings or press **Shift + V**. The LED ring glows green when live and red when muted. Changing the mix, adjusting the stand and entering VR with a desktop mic preserve your mute choice. Bloom silences the mic when the page or headset is hidden or tracking is lost. It resumes when you return unless you muted it. Exiting VR releases the mic.

**Echo delay** starts at the original arena timing of **22 ms**. Lower it to bring reflections closer to your voice. At **0 ms** only the direct voice plays. Device and browser latency can still be audible.

## Mirror an iPhone to the mic stand

1. Connect both devices to the same Wi-Fi. Open [Bloom](https://jjmata.github.io/bloom/) on Quest or desktop and select **Desk → Phone → Get pairing code**.
2. Open [the phone page](https://jjmata.github.io/bloom/phone/) in Safari on your iPhone. Enter the six digits within three minutes and tap **Pair with stage**.
3. Only proceed if the four digits match on both screens. Turn on Focus to hide notifications. Everything visible on the phone can appear on stage.
4. Tap **Share screen → Share Entire Screen**. Check that the clock moves in the Desk preview. Leave Safari running, keep the phone unlocked and open lyrics in your music app.
5. Select **Enter VR + mic** on Quest or **Go to mic** on desktop. The phone rotates with your screen. Stop sharing from the phone, select **Desk → Phone → Stop mirroring**, or exit VR to restore the previous lyrics.

Bloom receives video only. Play music through your phone or speakers. Some music apps pause playback or hide content while sharing.

Phone pairing requires a hosted stage and internet access. PeerJS Cloud helps the browsers connect, and Google STUN helps them find a direct WebRTC route. Networks that isolate devices can block pairing. Bloom uses no TURN relay. It does not record the screen or send pairing codes or video to Analytics.

## Lead the crowd

Nod steadily three or four times. The pit bounces to your tempo and the stands sway, including the center section behind the front rows. Stop nodding and the crowd keeps time for two beats, then settles over three more.

When Bloom detects a hop, some fans jump while others keep swaying. Nearby sections tend to respond first. A few people jump twice. Repeated jumps draw fewer responses until the crowd recovers. Only try a hop if you have clear space.

Both reactions run together, even with the mic off. Bloom uses headset pitch and height locally. After leaving VR, open **?** to see the last detected tempo and jump count. Similar head movements can register as hops.

On desktop choose **On stage** or **Runway**, drag up and down to set the beat and press **J** to cue a jump. If the lights are paused, resume them to enable crowd movement.

## Traffic measurement

Only the [GitHub Pages version](https://jjmata.github.io/bloom/) loads Google Analytics, and only after you allow analytics cookies. You can play without choosing or decline. Open **? → Reset cookie choice** to turn off measurement and choose again. The preference is stored in your browser.

Bloom measures visits, referral sources and feature use. Each event includes a coarse `bloom_device` category inferred from the browser. Quest includes the headset's regular browser window. Desktop includes PC browsers that may drive a headset. Mobile includes tablets. Unrecognized browsers fall under Other.

| GA4 event | When it counts |
| --- | --- |
| `page_view` | The hosted page loads with consent or the visitor opts in. |
| `vr_entered` | The first visible immersive frame renders successfully. |
| `mic_enabled` | Mic capture and live monitoring start successfully. |
| `vr_with_mic` | A visible immersive frame renders with a live, enabled, unmuted mic. |

Each event fires at most once per page load. In GA4 Explore, compare **Total users** by **Bloom device** (event-scoped `bloom_device`) and **Event name**. One person on multiple browsers can count more than once. Mic use indicates an enabled microphone, not whether anyone sang.

Bloom sends no audio, mic levels, song selections or lyrics to Analytics. It strips page query parameters and limits referrers to their origin. Keep enhanced measurement off in the web stream to avoid collecting link clicks and form interactions. [How Google uses data](https://policies.google.com/technologies/partner-sites).

Downloads, local previews and forks skip the tag. If you move the public site, update the URL and cookie path in [src/analytics.js](src/analytics.js) and the GA4 web stream.

## Controls

| Action | Desktop | VR |
| --- | --- | --- |
| Walk | W A S D | Left stick |
| Look or turn | Drag or arrow keys | Head tracking or right stick sideways |
| Change position | 1 balcony, 2 mic, 3 runway, 4 overhead | Left trigger switches between mic and runway |
| Change lighting | L | Right trigger |
| Previous or next line | [ or ] | Right stick up or down |
| Cycle mic height | G | Left middle-finger grip |
| Microphone | V opens settings, Shift + V toggles mute | Right middle-finger grip toggles mute |

For a headset, open the page over HTTPS in a WebXR browser. Prepare your lyrics and select **Enter VR + mic**. If the button is missing, open **?** for the browser’s VR status.

## Revisions

The first four playable commits preserve the original stage, Quest support, live microphone and mixing desk builds in order. Each includes the matching source and a standalone game at the same path.

## Development

The root [index.html](index.html) is the playable single-file build. Its scripts, styles and four WebP textures are embedded. Edit [src/](src/) and rebuild with Node.js 18 or newer. No packages are required.

```sh
node scripts/build.mjs
node scripts/build.mjs --check
node scripts/test-analytics.mjs
node scripts/test-desk-phone.mjs
node scripts/test-mic.mjs
node scripts/test-pa.mjs
node scripts/test-mirror.mjs
node scripts/test-phone-link.mjs
node scripts/test-phone-sender.mjs
node scripts/test-screen.mjs
node scripts/test-rhythm.mjs
node scripts/test-jump.mjs
```

Only hosted phone pairing needs the [phone/](phone/) directory. The stage loads [PeerJS 1.5.5](phone/peerjs-1.5.5.min.js) from the peerjs npm package on demand. See its [MIT license](phone/peerjs-LICENSE.txt).

Commit the source and rebuilt HTML together. To try an older version, select a commit in the [game file history](https://github.com/jjmata/bloom/commits/main/index.html) and download its raw `index.html`.

## License

Bloom is available under the [MIT License](LICENSE). Third-party players, music and any lyrics you supply remain subject to their respective terms and rights.

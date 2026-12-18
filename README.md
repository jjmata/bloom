# Bloom

Walk a crescent of flowers under the lights of a full arena. Download `index.html` and open it in a WebGL 2 browser. Press **2** to step onto the stage or **3** for the runway. Move with **W A S D**, drag to look around and press **L** to change the lights.

## Immersive VR

Open the page over HTTPS in a WebXR browser and choose **Enter VR** when available. Walk with the left stick and turn with the right. The left trigger moves you between the microphone and runway. The right trigger changes the lighting.

## Live microphone

Put on headphones and start with low volume. Select **Mic**, choose **Enable mic** and allow microphone access. Walk toward or away from the stand to change the vocal level. Use the mic panel to adjust PA level and echo. Voice monitoring runs locally.

## Development

The root [index.html](index.html) is the playable single-file build. Its scripts, styles and four WebP textures are embedded. Edit [src/](src/) and rebuild with Node.js 18 or newer. No packages are required.

```sh
node scripts/build.mjs
node scripts/build.mjs --check
```

Commit the source and rebuilt HTML together. To try an older version, select a commit in the [game file history](https://github.com/jjmata/bloom/commits/main/index.html) and download its raw `index.html`.

## License

[MIT](LICENSE)

# SketchRx (Android)

Native Android client for SketchRx.

## Design system

All mobile UI work must follow **[`docs/MOVE_SKETCH_MOBILE_DESIGN_SYSTEM.md`](../docs/MOVE_SKETCH_MOBILE_DESIGN_SYSTEM.md)** (v1.0).

Theme tokens: `app/src/main/res/values/colors.xml`, `dimens.xml`, `themes.xml`.

## Local configuration

Copy [`local.properties.example`](local.properties.example) to `local.properties` and set:

- **`physio.sketch.apiUrl`** — your deployed web app URL (e.g. production or `http://10.0.2.2:3000` for emulator → host machine). If omitted, Gradle defaults to `https://www.example.com`, which breaks API calls and can surface confusing HTML error pages.
- **`physio.sketch.shareHost`** — hostname for patient share links / PDF QR codes.

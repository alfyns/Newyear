# നീയും ഞാനും · For Rosemary (2027)

A cinematic moonlight New Year 2027 greeting website made with love by **Alfy** for **Rosemary**, inspired by *"The moon is beautiful, isn't it?"* (*Tsuki ga kirei*).

## Highlights
- **After Effects-style opening & typography** — anamorphic cinema bars, blur-to-sharp text choreography, and a masked light-sweep shimmer across the Malayalam calligraphy (`img/title.webp`).
- **Procedural 60fps Moon & Sky** — dynamic lunar phases evolving from waxing crescent to full moon as you scroll, twinkling starfield, shooting stars, floating bokeh, and interactive fireworks.
- **Fixed & Pixel-Aligned B&W ↔ Colour Portraits** — aligned cutout mattes across all three pairs (including restoring Rosemary's left ear in `b-bw.webp`), edge-defringed silhouettes, and custom cinematic framing that removes every awkward hard cut.
- **Interactive Moonlight Touch Reveal** — scroll to bloom from monochrome to colour, glide/touch to paint colour by hand, or toggle between **B&W**, **Touch**, and **Colour**.
- **Midnight 2027 Countdown** — live IST countdown with automatic fireworks finale and a `Preview midnight` replay button.
- **Wax-Sealed 3D Letter & Sky Lantern Wishes** — tactile flip envelope and floating sky lanterns saved in `localStorage`.
- **Ambient Moonlight Soundscape** — soft generative Web Audio chord pad and chimes with a mute/unmute HUD pill.

## Adding Your Background Song
1. Create an `audio/` folder in the project root.
2. Place your legally owned MP3 file as `audio/spend-it-with-you.mp3`.
3. It will auto-play with a smooth fade-in when **Yes, it is** is tapped, and toggle via the top-right **Sound** button. If the file isn't added, the site falls back automatically to the soft ambient moonlight pad. *(Keep copyrighted songs out of public GitHub repositories if you don't have redistribution rights.)*

## Deploy to GitHub Pages
1. Push all files (`index.html`, `style.css`, `app.js`, and `img/`) to your GitHub repository.
2. Open **Settings → Pages** in the repository.
3. Under **Build and deployment**, choose **Deploy from a branch**, select **`main`** (and **`/ (root)`**), and click **Save**.
4. Your greeting site will go live at `https://<your-username>.github.io/<repo-name>/`.

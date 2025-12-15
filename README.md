<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/1oZ8UU-Y9GBs2pkkTcAEgYDoxFKgwV0FU

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Progressive Web App (PWA)

- **Setup:** This project uses `vite-plugin-pwa` to enable PWA features (service worker and web manifest). The plugin is configured in `vite.config.ts` and registers a service worker in `index.tsx`.
- **Icon:** The application icon is located in the `public/` directory (`lovepik-calendar-png-image_400219366_wh1200.png`) and is referenced in the generated manifest.
- **Test locally:**
   - Run `npm run dev` (the plugin's `devOptions.enabled` is on so SW is active in dev).
   - Open DevTools → Application → Manifest to inspect the generated manifest and icon.
- **Build & preview:** Run `npm run build` then `npm run preview` and open the site to test installability and offline behavior.

- **Generate icons:** If you want the 192x192 and 512x512 icons to be generated from the large source image, run:

```bash
npm install
npm run generate-icons
```

This will create `public/icon-192.png` and `public/icon-512.png` used by the manifest. The repository includes these generated icons now.

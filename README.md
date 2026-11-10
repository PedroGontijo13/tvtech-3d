# TVTech 3D

Cyberpunk landing page for TVTech. A fixed Three.js scene (rainy neon city) is driven by scroll: the camera descends from the sky into the street while GSAP animates the content on top.

Plain HTML, CSS and JS. GSAP, ScrollTrigger and Three.js (r128) load from cdnjs, and fonts come from Google Fonts, so you need internet access.

## Run locally

```bash
git clone <this-repo>
cd tvtech-3d
npx serve -l 4173 .
```

Open http://localhost:4173. Any static server works; opening `index.html` directly also works in most browsers.

## Files

- `index.html` – content and structure
- `styles.css` – cyberpunk theme (tokens from the "Cyberpunk Glitch" design system)
- `main.js` – boot sequence, text scramble, city scene, scroll-driven camera, CRM lead animation

## Notes

- The city renders at low resolution on purpose (lo-fi pixels). Change `PR` in `initCity()` in `main.js` to trade sharpness for speed.
- `prefers-reduced-motion` turns the animations off.

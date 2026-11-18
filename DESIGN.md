# Kineframe design

A calm, light movement atlas. The body is the focal point; controls stay quiet around it.

## Tokens (`style.css`)

- **Color:** mint-grey page, white surfaces, deep teal ink. Teal marks actions and selection. On the body, solid teal is a primary muscle and pale teal a secondary one.
- **Type:** Manrope for headings and the wordmark, DM Sans for everything else.
- **Shape:** radii 14, 20, 28 and 36 px; controls are pills.
- **Depth:** one soft shadow and one lifted shadow. Translucency only on the header and camera control.

## Motion

- Press feedback in 120 ms. Selection indicators slide in 300 ms with a slight spring.
- Camera moves use critically damped springs and can be redirected mid-flight.
- Exercise movement uses minimum-jerk easing with named phases; lowering is slower than lifting.
- With reduced motion, demonstrations start paused and interface transitions are removed.

## Rules

- Selection is never shown by color alone: buttons carry `aria-pressed`, muscles are also listed as text.
- Touch scrolling passes through the 3D view; the wheel zooms only with Ctrl/⌘ or in fullscreen.
- Render only when something changes, and stop when the view is hidden.
- Say what has not been reviewed.

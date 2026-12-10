# Nairobi Life — Open World

A fresh mobile-first 3D role-play game foundation set in Nairobi, Kenya.

## Current playable foundation
- Third-person 3D character and camera
- Touch joystick, touch camera-look area, run, talk and enter controls
- Nairobi CBD street/building geometry loaded from OpenStreetMap Overpass data
- Procedural fallback city if map data cannot be reached
- NPC conversations and enterable sample interiors
- Static-site deployment on Render

## Run
Open `index.html` through a local static server, or deploy this repository as a Render Static Site. The 3D engine is loaded from jsDelivr, and map geometry is requested from the public OpenStreetMap Overpass service, so an internet connection is required.

## Controls
- Phone: left joystick to move; drag the right side of the screen to rotate the camera.
- Desktop: WASD / arrow keys to move, Shift to run, F to talk, E to enter/exit.
- Approach an NPC or building and use the matching on-screen action.

## Important scope note
This is the clean first playable foundation, not yet a complete Google Earth-scale Nairobi or a GTA V-level production. The next stages are district streaming, better licensed 3D assets, vehicles/traffic, richer interiors, missions and save data. Google Earth imagery/3D assets are not bundled or copied.

# Vespera 2.0 · Atelier

Vespera is an interactive 3D character studio with a modular fantasy wardrobe. Rotate the figure, combine costume pieces, choose a pose and expression, then export a rigged model. The viewer runs locally and needs no account, external services or runtime downloads.

This guide applies to the [archived Atelier 2.0 source](https://github.com/sharkysan/Vespera3D/tree/b5160341eccefd0a6e9452dfdff642e49c33e893). For the current version, follow the [Studio instructions](../README.md).

![Atelier costumes](atelier.jpg)

## Quick start

For a source checkout, install Node.js 20+ with npm and Python 3.12. From the project root, run

```sh
npm ci
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python build.py --test
```

On Windows use `.venv\Scripts\python.exe` in place of `.venv/bin/python`. Open **dist/index.html** in a recent Chrome, Edge, Firefox or Safari browser. If you already have the standalone HTML download, open it directly. Build output, sample GLBs, the Blender scene and installed dependencies stay out of the GitHub source tree.

## What's new in Atelier

- The torso and limbs use contours sampled from a subdivided MakeHuman body. The fitted surfaces retain the existing wardrobe seams and facial rig.
- The Original outfit has overlapping scales, rolled trim, gem settings, linked chains, thigh straps and buckles. Use **Armour detail** for a closer look.
- **Motion → Lighting** switches between Studio, Moon and Ember. Three.js uses WebGL 2 for skinning, per-material lighting and surface detail. A software renderer keeps the same geometry and controls on devices without WebGL 2, with simpler shading.
- GLB and Blender exports carry separate material slots with metal and roughness settings. Browser lighting, microdetail shading and camera-dependent texture blending stay in the viewer.

## Dress the doll

Choose Original, Nightfall or Solara with the left portraits or keys 1–3. The sliders icon opens **Mix parts**. Select a headpiece, top, bottoms and boots. The headpiece can be removed. Wings can be absent, folded or open. The **Zip down** and **Zip up** controls appear with the Nightfall top. Selecting a full preset restores that outfit's default wings and closes the zipper.

Use **Bust size** to adjust the torso and the fitted tops together. The range is 0–100, with 50 as the default. Values indicate relative size. The slider distributes the change across the width, height and depth of the fitted chest. The dial stays in sync when you change a costume, switch individual pieces or open the jacket. The curved arrow beside the number resets just the size. Reloading the page starts a new session.

Drag horizontally to turn. Drag vertically to tilt, or to pan when zoomed in. Pinch or scroll to zoom. Double-click for a portrait. Arrow keys, plus, minus, space and Home also control the camera. The camera button saves a PNG. The download arrow saves a textured GLB of the currently worn pieces, including the selected size, zipper and wing positions. The browser saves your chosen shape directly into the geometry.

## Change the expression

In **Motion → Expression**, choose **Close-up** to frame the face. Try **Smile** at 60% for a subtle smile, or choose **Smirk** for a raised brow and one lifted mouth corner. **Focus**, **Concern** and **Surprise** change the eyes, eyebrows, cheeks, lips and chin. Drag to inspect the profile. **Neutral** clears the expression. **Full view** returns to the full figure. The expression stays on the doll while you change poses, outfits or the camera.

Exported GLBs retain the selected expression as an initial weight and include all five editable morph targets on **Face**. Both the static and animated exports hold the selected expression. Use Blender to keyframe facial changes. These are closed-mouth expressions. The rig has no dialogue or eye-tracking system.

## Pose and animate

Open **Motion** with the figure icon on the bottom toolbar. It starts open on larger screens. Choose Rest, Grace, Open or Wave. Expand **Adjust pose** to see the five sliders. They adjust the head, torso, left arm, right arm and elbow bend. Left and right refer to the character. Wave opens the right palm, spreads the fingers and raises the forearm. Play the motion to see the wrist turn. Moving the elbow slider replaces that gesture with the chosen bend. Change outfits at any time to retain the pose.

1. Select **Solara**, **Open** and **Cape** to see the skirt and cape together.
2. Press **Play motion** and move the wind slider. Try the side and back views. With reduced motion enabled, press Play explicitly.
3. Download while playing for a rigged GLB with an eight-second loop. Pause first to export the current pose with its skeleton. Choose **Reset pose** for a still neutral pose and the original wind setting. The cape toggle remains independent.

The animation follows the selected pose, hair, skirt, cape and wind settings. The export records the current zipper position, body size and wing spread. It excludes camera moves, the stage and changes you make to the controls during playback. GLB viewers differ in how they display a rig in a static pose.

## Work in Blender

Open **models/Vespera.blend** in Blender 4.3 or later. A packed texture atlas, camera and lights are included. Open the numbered collections in the Outliner. Keep one item visible in each of Tops and arms, Bottoms and Boots. Keep Face, Hair and Torso visible in the first collection. Adjust **Scene Properties → Custom Properties → Bust size** to fit the torso and all three tops at once. An additional corrective shape on the jacket keeps the open collar aligned. Toggle the eye for viewport visibility and the camera for render visibility. The jacket has a **Zip down** shape key under Object Data Properties. A value of 0 closes it and 1 opens it. Use Numpad 0 for the camera and F12 to render.

Press Space to play **Breeze**. Frames 0–191 run at 24 fps, and frame 192 repeats the opening key. The cape starts hidden in collection 07. Enable both its eye and camera icons to include it. Collection 08 contains **Vespera Rig**. Show it with the eye icon, select the armature and enter Pose Mode. To start from neutral, unlink Breeze with the X in the Action Editor, select all bones in Pose Mode and press Alt-G and Alt-R. Breeze has a fake user so you can select it again. Make a new action before keying your own pose.

Select **Face → Object Data Properties → Shape Keys**. Use the five facial keys from 0 to 1 and return them all to zero for Neutral. To animate a smile, hover over the Smile value and press I at frame 0 with the value set to 0. Move to frame 36 and key a value of 0.75, then return to 0 and key it at frame 96.

The four sample GLBs contain skinning, an animation, facial shape keys and a Bust size morph target on the torso and top. **Vespera** includes the original armour, wings and cape. Nightfall and Solara present the alternate outfits. Midnight combines the tiara, open jacket, blue skirt and black boots. A morph weight of 0 is the default. Use −1 and 1 for the two size limits in editors that support negative weights.

## Rig and simulation

The 158 bones comprise 48 body and accessory bones, 24 hair guides, 44 skirt guides and 42 cape guides. Each vertex has up to four weights. The browser solves angular springs at a fixed 120 Hz with gravity, damping, head motion, wind load and forces between neighbouring guides. The cape uses a grid of seven columns with six links each. Its top edge follows the shoulders. The skirt has 22 separate pleats. Fitted clothing and rigid armour follow the body skeleton. The simulation is for the loose pieces.

The source of the simulation is **src/viewer/motion.js**. The exported GLBs and the Blender file store sampled bone animation, so playback requires no custom simulation code. Rerun the build after editing solver parameters. The simulation has no full cloth collision solver or strand-level grooming. Strong wind and extreme joint angles can cause hair, clothing or wings to intersect. The garment slots include sections of the limbs, so use the supplied groups together.

## Build models and run additional checks

Add `--glb` to the build command to export four sample GLBs. This requires ImageMagick 7 on PATH. Add `--blend` to generate those GLBs and assemble the editable Blender project. This also requires Blender 4.3 or later on PATH. To build and verify everything, run

```sh
.venv/bin/python build.py --test --blend
blender -b models/Vespera.blend --python-exit-code 1 -P tests/blender_check.py
```

On Linux with Mesa EGL and GLESv2, run `.venv/bin/python tests/shaders.py` to compile and link the GLSL shaders without a display. This check covers the shader program only. To check browser integration, open the viewer with WebGL 2 enabled and inspect the `data-engine` attribute of `main` in developer tools. It reads `Three.js` or `Software`.

For unbundled development, run `python3 -m http.server 8000 --directory src/viewer` after building and visit <http://localhost:8000/>. After changes to the GPU module, rebuild its bundle with `node tools/bundle.cjs`. Deploy only **dist/index.html**.

## Project structure

| Path | Purpose |
| --- | --- |
| src/human.py | Subdivide the MakeHuman reference, extract body contours and fit the torso and limbs |
| src/atelier.py | Generate overlapping scales, trim, fittings, straps and the leather belt |
| src/materials.py | Generate the leather, metal, scale and fabric swatches and detail texture |
| src/viewer/gpu.js | Skin and shade the active pieces with Three.js and GLSL ES |
| src/hands.py | Generate the hand surfaces, webbing, gloves and nails and preserve the individual finger weights |
| src/viewer/expressions.js | Calculate the five facial shapes and their changes to surface normals |
| src/head.py and src/assets | Fit the anatomical head and eye geometry to the supplied character |
| src/figure.py | Build face materials, hair, armour and wings, join the sets and pack the geometry |
| src/anatomy.py and src/fit.py | Sculpt the shared torso and generate the fitted shells, neckline, straps and fit guide |
| src/hair.py | Generate layered locks from curved guides with taper, roll and variable thickness |
| src/wardrobe.py | Generate Nightfall and Solara, including the mask and each skirt panel |
| src/zipper.py | Generate two jacket fronts, metal tracks and the slider guide |
| src/viewer/motion.js | Build and bind the skeleton, drive poses and run hair and cloth physics |
| src/viewer | Camera, controls, renderer, stage, GLB export, textures and compiled geometry |
| src/offline.py | Embed assets and compressed mesh data into one HTML document |
| tests/check.cjs | Check 648 wardrobe combinations, sizing, zipper, motion, wind response, offline bundle and both GLB modes |
| tools | Export rigged models and assemble the editable Blender file |

## Design notes

The wardrobe has 17 mesh objects, including separate face, hair and torso objects. The torso is shared by all looks and includes a lining beneath the tops. The armour and corset sit on this surface with raised straps and folded edges. Nightfall uses two moving fronts and an independent slider track. Tops include their matching arms and gloves. The other clothing groups include matching limb sections with shared seams at the waist and thigh.

In the viewer, the size control displaces the mesh from its neutral coordinates, changing width, depth and the lower contour. The renderer recalculates the surface normals. The slider uses a fitted shape for each garment. Hardware moves with the panels. Extreme sizes can stretch the texture, especially near seams.

To change the silhouette, edit the Python geometry and rebuild. To add a new slot, update the index table in figure.py, the renderer's equip method, the part names in export.js and the swatches in viewer.js.

The portrait is a reconstruction. The browser blends the frontal and side projections as the camera moves. Standard GLBs use a fixed texture projection, so some joins, especially at the cheeks, shoulders and waist, can look different in another renderer. Each GLB contains the shared atlas, including reference imagery for all three outfits. Keep that in mind before sharing it.

## Credits

The [MakeHuman Community core assets](../src/assets/human/README.md) provide the CC0 base mesh, body targets and reference weights. The linked file lists each source at its upstream revision. The Python build reads these data files directly. No MakeHuman installation is required.

The viewer uses [Three.js](https://github.com/mrdoob/three.js) under the MIT licence. The offline build includes the licence notice. esbuild bundles the renderer during the build.

The anatomical head and eyes come from Blender Studio Human Base Meshes 1.4.1, realistic female by Dan Ulrich (CC0), distributed as the aligned bl_f.glb in [Headmap](https://github.com/headmap-app/headmap/tree/main/assets/heads). Its original notice is included in src/assets. The asset blob SHA is 10e9e55e5ead1dc417daa0a8cee35eb02a3cbf8b. Vespera uses a fitted version of the mesh, with new materials. The supplied turnaround and generated portrait, profile and alternate outfit studies are the texture sources. The asset's CC0 notice applies to that Blender base mesh.

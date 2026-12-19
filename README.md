# Vespera3D · Doll Studio 4.8

Vespera is a browser-based character studio. Start with Elise, combine pieces from nine costumes, change poses and expressions, and export your character for Blender.

**[Download the complete project](https://github.com/sharkysan/Vespera3D/archive/refs/heads/main.zip)** · [Rebuild the viewer](#repack-the-wardrobe) · [Compare the face renders](docs/elise-4.8.jpg)

Earlier versions include [Studio 4.7](https://github.com/sharkysan/Vespera3D/tree/studio-4.7), [Portrait 3.0](https://github.com/sharkysan/Vespera3D/tree/portrait-v3) and [Atelier 2.0](https://github.com/sharkysan/Vespera3D/tree/b5160341eccefd0a6e9452dfdff642e49c33e893). The [Atelier guide](docs/atelier.md) describes the original three-costume viewer.

## Quick start

Extract the ZIP or clone the repository. Open **dist/index.html** in a current browser. Drag to rotate, scroll to zoom and press Home for the full figure. The first view frames Elise from head to upper thighs. Use **Close-up** to inspect her face.

- **Face & hair** offers Elise, Sienna, Multiview, Lucia and Iris. Choose Chignon, Silk, waves, a bob, an asymmetric cut, a ponytail, long cascading hair, spiral curls, pigtails or the Siren cut. Use the palette or the custom colour picker for hair and complexion.
- Keys 1–9 select Original, Nightfall, Solara, Harley Quinn, Evelynn, Ravena, Moondust, Lagoon or Hibiscus. **Mix parts** changes the headpiece, top, bottoms and boots independently. For Nightfall, press **Zip down** for the full opening. Use **Mix parts → Zip depth** for an intermediate position or **Remove mask** to keep the ears alone. The two new costume presets select their own hairstyles. Switching away restores your previous cut and colour.
- Select **Mix parts → Studio look** for the fitted black knit and leopard skirt. Both are available separately. Append `#studio` to the viewer URL to open that look in the Cover pose with a plain Softbox background.
- Adjust bust size and choose one of eight shapes. Use **Motion** for 17 poses, individual joint controls, wind, cape and playback. Expressions stay active when switching heads.
- The camera saves a PNG. Download exports the current outfit, hair, colours, fit, head and pose as a rigged GLB with facial morph targets. Start playback before downloading to include an eight-second loop.
- Open **3.3 archive** under **Face & hair** to visit the separate evening gown viewer. Reloading starts a fresh session.

All five heads use the [USC ICT FaceKit](https://github.com/USC-ICT/ICT-FaceKit) topology and blink shapes, with custom sculpting and projected portrait textures. The [MIT licence](wardrobe/assets/ICT-LICENSE.txt) is included in the rig and exports. The original Atelier body uses MakeHuman CC0 anatomical profiles. Clothing and skin can show seams or baked shadows. Hair, the cape and other layers can intersect during motion. The viewer has no collision solver.

The two new costumes use details from the supplied costume photographs. Their prepared material atlas is included. The original photos are only needed to rebuild the atlas with `node wardrobe/costume-atlas.cjs harley.png evelynn.png`.

## Elise in 4.8

The new eyelids sit closer to the irises. The smile raises the cheeks and lower eyelids together. The nose bridge, chin, jaw and temples have been reshaped in profile. The revised portrait projection adds a softer lash line and smaller eye reflections. The Sleek hairline now uses an extra layer of individual strands. The update uses the existing ICT rig and contains no Epic MetaHuman assets.

For the browser build, keep the entire **dist** directory together, including **studio-mesh.js**. For a single portable HTML file, use the offline command below.

![Elise in 4.7 and 4.8 rendered at three angles alongside the generated design reference](docs/elise-4.8.jpg)

## Elise in 4.7

Select **Face & hair → Load Elise look** to restore the new brunette, softbox, straight hair, black top and leopard skirt. **View references** opens the two generated images used for the proportions and texture projections. The canvas remains a rigged 3D mesh. Select Sienna for the previous face and its Silk cut.

Elise shares the ICT expression topology. The fitter changes the nose bridge, eyelid aperture, cheek and chin contours and transports the face, mask, normals and expression offsets together. Separate eyeballs and lashes move with gaze and blinks. Sleek uses a centre part, two continuous back panels and finer strands bound to the hair rig. The custom occlusion map follows the head and clothing vertices.

The fitted silhouette uses separate garment grids, a shaped waist, revised upper arms and tights. It activates with Elise, the matching knit and skirt, and compatible footwear. The original armoured boots and other outfit combinations keep the wardrobe body and joint interfaces. The other nine outfits retain their original fit. The hands still use the shared finger rig. The hairline and fingers are stylised, and extreme poses can show intersections. The generated studies are visual targets. They are not frame captures from the viewer.

All prepared assets are included. With Node dependencies installed via `npm ci`, the following steps regenerate the projection, reference sheets, fabric charts, ambient occlusion and a rigged example. Use a C++17 compiler with OpenMP for the optional lighting bake. Repacking with the supplied assets requires only Python 3.

```sh
node wardrobe/import/elise.cjs wardrobe/import/elise-face.png
node wardrobe/import/studies.cjs
node wardrobe/import/knit.cjs
mkdir -p /tmp/vespera-elise
node tests/photometry.cjs /tmp/vespera-elise '-1,9,9,1' Silk Elise
g++ -std=c++17 -O3 -fopenmp wardrobe/import/visibility.cpp -o /tmp/vespera-bake
/tmp/vespera-bake /tmp/vespera-elise
gzip -9n -c /tmp/vespera-elise/occlusion > wardrobe/assets/elise-ao.gz
python3 wardrobe/pack.py --offline Vespera-4.8.html
node tests/elise-check.cjs Vespera-4.8.glb
blender -b --factory-startup --python-exit-code 1 -P wardrobe/import/studio-blend.py -- Vespera-4.8.glb Vespera-4.8.blend
```

The internal hairstyle key remains `Silk` for compatibility. With Elise selected it exports the mesh named `Sleek hair`. The GLB carries contact shading in vertex colours. Studio uses its own real-time shader, so external renderers may light the skin, eyes and hair differently.

## Sienna in 4.6

Version 4.6 opened with Sienna and Silk hair. For a clear view of the jaw, choose **Chignon → Side**. Select **Multiview** for the 4.5 face. **Play** animates the eyes and expression. You can switch styles during playback.

The new face uses an original synthetic [three-view study](wardrobe/import/sienna-study.png). The fitter reshapes the existing cage and expression targets, transports the normals and fits the mask. An offline projection samples the studio views into the skin chart. The eyes have independent texture coordinates. The body retains the existing wardrobe rig, with a local change to the throat on Sienna.

Two ray-traced ambient occlusion maps add contact shadows for the studio look. The viewer selects a map by hairstyle and restricts the garment contribution to matching studio pieces. Lighting is precomputed in a neutral pose. Hair movement, extreme expressions and mixed outfits can reveal approximations. The GLB carries the occlusion as vertex colour. External viewers light the materials themselves.

The prepared assets are included. To regenerate them from the repository root, run the following commands with the Node dependencies and a C++17 compiler with OpenMP installed.

```sh
node wardrobe/import/register.cjs wardrobe/import/sienna-study.png
g++ -std=c++17 -O3 -fopenmp wardrobe/import/visibility.cpp -o /tmp/vespera-bake
for cut in Silk Chignon
do
  mkdir -p "/tmp/vespera-$cut"
  node tests/photometry.cjs "/tmp/vespera-$cut" '-1,9,9,1' "$cut" Sienna
  /tmp/vespera-bake "/tmp/vespera-$cut"
done
node wardrobe/import/pack-visibility.cjs /tmp/vespera-Silk /tmp/vespera-Chignon
python3 wardrobe/pack.py
node tests/portrait-check.cjs
```

### Lighting and jaw controls

In **Face & hair**, switch **Humanoit lighting** off and on to compare Sienna under the same studio lights. The browser uses a curvature-dependent skin diffusion table, corneal reflections and iris detail adapted from [Humanoit](https://github.com/azakhary/humanoit) under its [MIT licence](wardrobe/assets/HUMANOIT-LICENSE.txt). The CPU fallback approximates the lighting. The GLB uses ordinary glTF materials. The desktop companion and its separately licensed assets are not required.

Select **Smile** and adjust **Jaw open** to see how the chin and lips move. Sienna has a hinged jaw with a short glide, a dark mouth lining and six upper front teeth. The other three heads retain their original expressions. The exported `jawOpen` shape key supports manual editing in Blender. This is a simplified mouth for portraits. It lacks the tongue, full dentition and speech controls.

The offline fitter adapts jaw motion and triangle checks from [Anyone3D](https://github.com/CharlieDreemur/Anyone3D) under its [MIT licence](wardrobe/assets/ANYONE3D-LICENSE.txt). It works directly on Sienna's existing topology. No external generation service receives portrait data. The audit checks front facial triangles at selected jaw and expression weights. Other combinations can still intersect.

To rebuild the jaw asset with NumPy and SciPy, then create a Blender 4.3 scene from the animated studio export, run these commands from the repository root.

```sh
node wardrobe/import/face-buffers.cjs /tmp/vespera-face
python3 wardrobe/import/anyone.py /tmp/vespera-face
python3 wardrobe/pack.py
node tests/portrait-check.cjs /tmp/vespera.glb
blender -b --factory-startup --python-exit-code 1 -P wardrobe/import/studio-blend.py -- /tmp/vespera.glb /tmp/vespera.blend
```

### Body contours in 4.6

The wardrobe splits the body into parts. The thigh and boot sections share a curved profile and surface normals on the common boundary. Separate knee and calf layers blend gradually. The same correction also eases the waist, wrists, arm contours and shirt folds. The shader retains inner-thigh and knee shading without adding horizontal shadows from absent sleeves or straps.

To reproduce this geometry, use the unchanged 4.5 source revision as input. The project already contains the baked result. Applying this pass twice would exaggerate the changes. Regenerate the contact shadows above after changing the geometry.

```sh
git show 5f8a3ab145dca1589a6f750454824b749b3bcd5b:wardrobe/assets/studio.gz > /tmp/vespera-45.gz
python3 wardrobe/import/contours.py /tmp/vespera-45.gz
node tests/contour-check.cjs
```

The regression check compares skinned positions and normals across the matching leg boundaries in all 17 poses. It does not check every possible garment intersection.

## Browser portrait in 4.5

The default cut is Silk in espresso brown. Select Chignon to see both ears and the jawline. **Face & hair → Play** starts the same eight-second loop as the motion panel. The eyes settle before head turns. Pausing returns the gaze to centre.

The studio uses the existing Multiview mesh, with a revised resting expression, eyelids and neck fit. The cylindrical skin chart, iris pigment and strand geometry are generated locally. Shoulder weights restrain the ends of the long cut. WebGL and the software renderer use the same mesh and pigments with different lighting calculations. GLB exports include the groom, rig and face actions. The browser shader and gaze texture movement are specific to the viewer.

To verify and export the studio outfit, run `node tests/portrait-check.cjs path/to/portrait.glb`. Run `python3 wardrobe/pack.py --offline path/to/viewer.html` for a single-file browser build.

## Multiview source in 4.4

The original 4.4 studio opened on the fitted knit, Multiview head and swept chignon. Use Front, ¾ and Side to compare casts from the same camera position. The fitted head carries 94,964 triangles including the eyes and lashes. The web groom follows 2,050 sampled strand paths over a textured cap and bun. The cut has a second crown height for the earlier heads. Multiview includes its own fitted Nightfall mask, eye shading and corrected blink.

The browser uses the existing articulated body, wardrobe and 17 motion presets. The separate Blender file has its own body, 38 poses, higher subdivision settings and a denser groom. Fine hair, eyelids and the neck seam can look different under real-time lighting. The three-view fit approximates the supplied sheet.

Keep `sculpt-44.js` alongside the hosted `index.html`. The standalone build inlines both the sculpt and the 3.3 archive. All prepared runtime assets ship in this repository. To rebuild the optional portrait bake, run Blender on a local copy of the private Multiview scene, then supply its original three-panel texture. The scripts use Blender 4.3, NumPy, SciPy and ImageMagick. Run the following from the repository root.

```sh
blender -b /path/to/Vespera-Multiview.blend --python-exit-code 1 -P wardrobe/import/extract.py
python3 wardrobe/import/bake.py bridge.npz /path/to/turnaround.jpeg
python3 wardrobe/pack.py
node tests/angles.cjs
```

The last command puts CPU previews in `/tmp/human`. To check the WebGL shader independently, pass `'-1,9,9,1' Chignon Multiview` after the output directory in the photometry command below.

## Studio fitting in 4.3

The Silk cut uses a swept scalp, layered locks and individually tapered flyaways. Its spare texture coordinates hold strand directions for the WebGL highlights. A smaller repeating normal map keeps the download compact. All eight earlier cuts are still available. Both faces have adjusted contours at the nose, chin, jaw and ears. The torso, wrist and fingers have a shared fit across the exposed joints. The knit and skirt have additional folds.

**Cover** shifts the model’s weight and rests one arm behind the body. **Softbox** uses the Studio light with a seamless background. During playback, the eyes alternate short fixations, the selected expression varies gently, and the fingers relax independently. The animated GLB includes the changing facial weights and blinking. Gaze shifts and strand highlights depend on the viewer shader and texture coordinates.

## Studio fitting in 4.2

The existing rig carries both head shapes, finger chains, masks and garment weights. This pass refits the jaw and nose, raises the head, narrows the neck, relaxes the fingers and extends the legs. The updated eyelid offsets use the same scale as the head. Shared deformation fields preserve garment registration. A continuous skin chart covers the torso. Individual tapered strands follow the original hair dynamics.

The shader uses broad studio highlights, warm diffuse wrap, local occlusion, corneal reflections and a separate hair highlight. The CPU fallback uses simpler lighting and supersamples still frames. GLB files use conventional materials and a single UV set per triangle. They cannot reproduce all the shader effects or the browser's blended UV transitions. The studio knit and skirt have modelled folds. Their shapes follow the rig without simulating cloth contact.

## Repack the wardrobe

The prepared meshes and texture charts are included. Repacking the offline HTML needs Python 3. Tests and thumbnail generation also use the Node dependencies in the lockfile.

```sh
python3 wardrobe/pack.py --offline Vespera-4.8.html
node tests/elise-check.cjs Vespera-4.8.glb
node tests/contour-check.cjs
node tests/multiview-check.cjs
node tests/portrait-check.cjs Vespera-4.6.glb
node tests/wardrobe-check.cjs
node tests/collection-check.cjs
node tests/nightfall-check.cjs
node tests/studio-check.cjs
node tests/catalogue.cjs Vespera-wardrobe.jpg
```

For a geometry rebuild, install NumPy, SciPy and Pillow, then set `ICT_MODEL` to the downloaded ICT FaceKit `FaceXModel` directory. Run `python3 wardrobe/prepare.py`, then `python3 wardrobe/refine.py` and `python3 wardrobe/editorial.py` once each, followed by `node wardrobe/swatches.cjs` and repack. The check scripts exercise the packed mesh, the five heads, all ten hairstyles, outfits, body settings, poses, the zipper and GLB animations.

For a direct comparison on a Linux machine with Mesa, NumPy and Pillow, run these commands from the project root. The capture uses the viewer’s own buffer layout, shaders and skeleton on a surfaceless GLES 3 context. The outputs are transparent PNGs in the chosen directory.

```sh
mkdir -p /tmp/vespera-study
node tests/photometry.cjs /tmp/vespera-study -1,9,9,1 Silk Sienna Neutral Rest
python3 tests/photometry.py /tmp/vespera-study
node tests/studio-check.cjs Vespera-Studio-4.3.glb
```

## Portrait Studio 3.3

Explore Vespera’s face and full-body proportions in an interactive 3D portrait. Choose a pose, change the lighting, adjust her expression and view the same sculpt from the front, three-quarter angle or side. Save a portrait as a PNG or export the current mesh as a GLB.

![Soft, Playful and Poised views rendered from the Vespera 3.3 mesh](docs/portrait.jpg)

Version 3.3 keeps the brown-eyed face from 3.2 and fits its depth to a second reference. The side view reveals the new brow, bridge, lips and jawline. The hair sweeps behind the cheek and the horn tips curl back towards the temples.

![Profile comparison of V1, 3.2 and 3.3 at 90 degrees](docs/profile.jpg)

**Soft** opens with a gentle smile. **Playful** tilts the head and raises the cheeks. **Poised** turns the shoulders and lifts the chin. Each preset changes both the pose and the expression. You can then adjust the smile, brows and gaze independently.

### Try the evening gown viewer

The build produces a single offline HTML file. Open **dist/portrait.html** in a recent browser. WebGL 2 provides the smoothest interaction. On devices without it, the viewer draws the same triangles in software and rotation can be slow.

| Action | Control |
| --- | --- |
| Inspect the silhouette | Pick Face, Portrait or Full body, then Front, ¾ view, Side or Back |
| Turn and tilt | Drag in the viewport or use the left and right arrow keys |
| Zoom or pan | Scroll or pinch, then drag vertically while zoomed in |
| Choose a pose | Select Soft, Playful or Poised in Studio |
| Return to neutral | Use the reset icon next to Expression |
| Adjust expression | Open Studio and move Smile, Brow or Gaze |
| Change the light | Choose Studio, Amber or Moon |
| Inspect the hair | Turn off Ram horns |
| Save a still | Use the camera icon |
| Export the current expression | Select Export GLB |
| Reset framing | Press Home with the model focused |

### Rebuild the portrait from source

Tested on Linux with Python 3.12, Node.js 24, Blender 4.3.2 and the pinned dependencies. The first build downloads Blender’s Human Base Meshes 1.4.1 archive, checks its SHA-256 digest and extracts the realistic female sculpt in background mode. Blender must be on PATH.

```sh
npm ci
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python build.py --test
```

If you already have the [original 1.4.1 ZIP](https://download.blender.org/demo/asset-bundles/human-base-meshes/human-base-meshes-bundle-v1.4.1.zip), pass its path to `build.py --archive /path/to/archive.zip --test`. After editing only the browser code, use `build.py --viewer-only --test` to reuse cached geometry. On Windows the Python executable in a virtual environment is `.venv\Scripts\python.exe`.

The tests check the embedded mesh, facial controls and both GLB variants. They also write **cache/Vespera-3.3.glb** and the three-view image **cache/Portrait.jpg**. On Linux with Mesa EGL and GLESv2, run `python3 tests/shaders.py` to compile and link the GPU shaders.

### How the portrait works

- [Sculpt extraction](tools/extract.py) evaluates the multiresolution mesh at subdivision level two.
- [Landmark fitting](tools/fit.py) uses a mirrored thin-plate spline to map the extracted head to the new portrait. The control points are in sculpt millimetres and reference pixels. Changing the reference requires refitting them and updating the two iris centres in the gaze control.
- [Profile fitting](tools/profile_fit.py) sets depths in millimetres at the brow, eyes, bridge, lips and chin. The [sculpt](tools/portrait.py) applies that fit to the head, separate eyes and lashes.
- [Skin coordinates](tools/skin.py) unwrap the cheeks, temples and nose. The [texture bake](tools/skin.cjs) samples the frontal and lateral photographs into a single texture at build time. Rotating the model leaves that surface unchanged. The gaze control shifts only the iris region within the eyelids.
- [Hair](tools/groom.py), [horns](tools/crown.py) and [tailoring](tools/suit.py) generate the locks, ridges, collar, trim and boots.
- [Geometry packing](tools/make.py) samples ambient occlusion with Embree and compresses the coordinates, normals, material properties and indices.
- [Three.js](src/gl.js) and the [software renderer](src/software.js) share the same [geometry and expression controls](src/core.js).
- [GLB export](src/export.js) writes the current geometry, vertex colours and a JPEG texture atlas. The complete study has eight mesh objects, 592,112 vertices and 989,348 triangles in the viewer. Export duplicates the vertices at the edge of the face texture to keep the UV islands separate.

### Portrait limitations

The 3.3 study has one fitted outfit and three upper-body poses. Its covered body and suit share a surface. The collar, trim, boots, hair, eyes, lashes and removable horns are separate objects. The GLB bakes the selected pose and expression into a static mesh. Lighting and the background stay in the viewer. Other renderers may show texture seams or different hair highlights. The face uses two fitted references and sculpted geometry. Both sides use the same lateral source. The skin retains some shading from the references. Extreme close-ups can reveal the texture boundaries and individual hair ribbons.

## Credits

The realistic female sculpt by Dan Ulrich comes from [Blender Human Base Meshes 1.4.1](https://download.blender.org/demo/asset-bundles/human-base-meshes/) under CC0. See the [original asset notices](art/Blender_HumanBaseMeshes_LICENSE.txt). The facial texture combines AI-generated front and side portraits created for Vespera. The horn material samples the profile study from the original character design. The separate eye surfaces, hair, lashes and accessories are built in 3D. The offline bundle retains the MIT notice for [Three.js](https://github.com/mrdoob/three.js). The asset licences apply to their respective components.

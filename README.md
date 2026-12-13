# Vespera3D · Portrait Studio 3.2

Explore Vespera’s face and full-body proportions in an interactive 3D portrait. Choose a pose, change the lighting, adjust her expression and view the same sculpt from the front, three-quarter angle or side. Save a portrait as a PNG or export the current mesh as a GLB.

![Soft, Playful and Poised views rendered from the Vespera 3.2 mesh](docs/portrait.jpg)

Version 3.2 introduces a new brown-eyed portrait. A landmark fit shapes the eyelids, cheeks, nose and lips, and separate depth adjustments define the profile. The face and both eyes share one coordinate frame, so the gaze starts aligned with the portrait.

**Soft** opens with a gentle smile. **Playful** tilts the head and raises the cheeks. **Poised** turns the shoulders and lifts the chin. Each preset changes both the pose and the expression. You can then adjust the smile, brows and gaze independently.

This branch develops a new character model independently of [Atelier 2.0 on main](https://github.com/sharkysan/Vespera3D/tree/main). For costume swapping, a poseable skeleton and animated exports, use Atelier.

## Try the viewer

The build produces a single offline HTML file. Open **dist/index.html** in a recent browser. WebGL 2 provides the smoothest interaction. On devices without it, the viewer draws the same triangles in software and rotation can be slow.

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

## Build from source

Tested on Linux with Python 3.22, Node.js 24, Blender 4.3.2 and the pinned dependencies. The first build downloads Blender’s Human Base Meshes 1.4.1 archive, checks its SHA-256 digest and extracts the realistic female sculpt in background mode. Blender must be on PATH.

```sh
git clone --branch portrait-v3 --single-branch https://github.com/sharkysan/Vespera3D.git
cd Vespera3D
npm ci
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python build.py --test
```

If you already have the [original 1.4.1 ZIP](https://download.blender.org/demo/asset-bundles/human-base-meshes/human-base-meshes-bundle-v1.4.1.zip), pass its path to `build.py --archive /path/to/archive.zip --test`. After editing only the browser code, use `build.py --viewer-only --test` to reuse cached geometry. On Windows the Python executable in a virtual environment is `.venv\Scripts\python.exe`.

The tests check the embedded mesh, facial controls and both GLB variants. They also write **cache/Vespera-3.2.glb** and the three-view image **cache/Portrait.jpg**. On Linux with Mesa EGL and GLESv2, run `python3 tests/shaders.py` to compile and link the GPU shaders.

## How the model works

- [Sculpt extraction](tools/extract.py) evaluates the multiresolution mesh at subdivision level two.
- [Landmark fitting](tools/fit.py) uses a mirrored thin-plate spline to map the extracted head to the new portrait. The control points are in sculpt millimetres and reference pixels. Changing the reference requires refitting them and updating the two iris centres in the gaze control.
- [Profile and surface](tools/portrait.py) shapes the bridge, lips and chin in depth, attaches the facial texture and places separate eyes and lashes. The gaze control offsets the iris texture within the eyelids.
- [Hair](tools/groom.py), [horns](tools/crown.py) and [tailoring](tools/suit.py) generate the locks, ridges, collar, trim and boots.
- [Geometry packing](tools/make.py) samples ambient occlusion with Embree and compresses the coordinates, normals, material properties and indices.
- [Three.js](src/gl.js) and the [software renderer](src/software.js) share the same [geometry and expression controls](src/core.js).
- [GLB export](src/export.js) writes the current geometry, vertex colours and a JPEG texture atlas. The complete study has eight mesh objects, 562,160 vertices and 949,508 triangles in the viewer. Export duplicates the vertices at the edge of the face texture to keep the UV islands separate.

## Scope and limitations

The current study has one fitted outfit and three upper-body poses. Its covered body and suit share a surface. The collar, trim, boots, hair, eyes, lashes and removable horns are separate objects. The GLB bakes the selected pose and expression into a static mesh. Lighting and the background stay in the viewer. Other renderers may show texture seams or different hair highlights. The face uses a fitted portrait texture and sculpted geometry. Extreme close-ups can reveal the texture boundaries and individual hair ribbons.

## Credits

The realistic female sculpt by Dan Ulrich comes from [Blender Human Base Meshes 1.4.1](https://download.blender.org/demo/asset-bundles/human-base-meshes/) under CC0. See the [original asset notices](art/Blender_HumanBaseMeshes_LICENSE.txt). The facial texture comes from an AI-generated portrait created for Vespera 3.2. The separate eye surfaces, hair, lashes and accessories are built in 3D. The offline bundle retains the MIT notice for [Three.js](https://github.com/mrdoob/three.js). The asset licences apply to their respective components.

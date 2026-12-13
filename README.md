# Vespera3D

Vespera3D is a browser-based 3D character studio. Mix pieces from three fantasy outfits, pose the character, adjust her expression and export a rigged model for Blender. The viewer runs offline from a single HTML file.

![Nightfall, Solara and Original outfits rendered in Vespera Atelier](docs/atelier.jpg)

**[Build the viewer](#quick-start) · [Atelier user guide](docs/atelier.md) · [3.0 portrait study](https://github.com/sharkysan/Vespera3D/tree/portrait-v3)**

## Choose a version

| | [Atelier 2.0](https://github.com/sharkysan/Vespera3D/tree/main) | [Portrait Studio 3.0](https://github.com/sharkysan/Vespera3D/tree/portrait-v3) |
| --- | --- | --- |
| Branch | `main` | `portrait-v3` |
| Best for | Dressing, posing and animating the character | Examining the new face and body from different angles |
| Wardrobe | Three presets with interchangeable parts | One fitted outfit and removable horns |
| Expression | Five editable shapes plus neutral | Smile, brow and gaze controls |
| Export | PNG, posed or animated GLB, optional Blender project | PNG and static GLB with the expression baked in |

## Quick start

Use **Node.js 20+**, **npm** and **Python 3.12**. These commands build Atelier from the default branch.

```sh
git clone https://github.com/sharkysan/Vespera3D.git
cd Vespera3D
npm ci
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python build.py --test
```

Open **dist/index.html** directly in a recent browser. The file contains the viewer, model and textures. No runtime server or account is required. On Windows, use `.venv\Scripts\python.exe` for the virtual environment.

## Try a first scene

1. Pick **Nightfall**, **Solara** or **Original**. Open **Mix parts** to combine a headpiece, top, bottoms and boots. The Nightfall jacket has a working zipper.
2. Open **Motion**. Choose **Wave**, adjust **Smile** and turn the camera to the side. Drag to orbit, scroll or pinch to zoom, and press Home to return to the starting view.
3. Enable the cape and press **Play motion**. Adjust the wind to see the hair, cape and pleats react.
4. Use the camera button to save a PNG. Download while motion is playing for an eight-second animated GLB, or pause first to save a posed GLB.

## Build and test

| Command after activating the virtual environment | Output |
| --- | --- |
| `python build.py` | Standalone viewer in `dist/index.html` |
| `python build.py --test` | Checks 648 wardrobe combinations, fit, zipper, expressions, rig and export |
| `python build.py --glb` | Four rigged sample models in `models/` |
| `python build.py --test --blend` | Tested viewer, sample GLBs and editable `models/Vespera.blend` |

The sample GLB build needs ImageMagick 7. The Blender build also needs Blender 4.3 or later. Put the executables on PATH. For an additional scene check, run `blender -b models/Vespera.blend --python-exit-code 1 -P tests/blender_check.py`.

## Inside Atelier

Python generates the meshes and fitted costume pieces. Three.js renders the 158-bone character with WebGL 2, with a software fallback for other devices. The browser simulates the loose hair and garments. Strong wind or extreme poses can cause intersections.

- [Body and wardrobe generation](src/figure.py) · [Anatomy](src/human.py) · [Armour](src/atelier.py)
- [Renderer](src/viewer/gpu.js) · [Motion](src/viewer/motion.js) · [GLB export](src/viewer/export.js)
- [Blender assembly](tools/blender_project.py) · [Tests](tests/check.cjs) · [Build and design notes](docs/atelier.md#design-notes)

## Credits

The project incorporates [MakeHuman reference data](src/assets/human/README.md), [Blender Studio base meshes](src/assets/Blender_HumanBaseMeshes_LICENSE.txt) and [Three.js](https://github.com/mrdoob/three.js). The [asset credits](docs/atelier.md#credits) describe the sources and their individual licences. The exported GLBs include the shared outfit texture atlas.

## Topics

[threejs](https://github.com/topics/threejs) · [webgl](https://github.com/topics/webgl) · [3d-character](https://github.com/topics/3d-character) · [character-customization](https://github.com/topics/character-customization) · [character-animation](https://github.com/topics/character-animation) · [avatar-editor](https://github.com/topics/avatar-editor) · [blender](https://github.com/topics/blender) · [gltf](https://github.com/topics/gltf) · [glb](https://github.com/topics/glb) · [python](https://github.com/topics/python) · [javascript](https://github.com/topics/javascript) · [offline](https://github.com/topics/offline)

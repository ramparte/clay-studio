# Clay Studio

Explore pottery by changing one thing at a time. Discover a silhouette, try a surface across a family of vessels, or develop a saved study into a slab pattern.

![Clay Studio with the tea bowl open](docs/studio.png)

## Start locally

Use Python 3.11 or newer and a modern WebGL 2 browser. From the unzipped folder run

```sh
python3 run.py
```

Open [the local designer](http://127.0.0.1:8842/) on that computer. Keep the terminal open. Use `python3 run.py --port 8850` for another port, then use that port in the address. No package install or account is needed. Three.js and OrbitControls ship with their [license](web/vendor/THREE-LICENSE.txt).

The default server listens on loopback. Saved designs live in `~/.local/share/clay-studio-local/favorites.sqlite3`. Set `--data` to use a different directory. Share the source archive or individual recipes separately from this file. A private hosted installation can put an identity-aware proxy in front of the loopback server. The optional `--private-origin` mode expects a trusted Tailscale Serve proxy, the full HTTPS origin, and an owner.sha256 file in the data directory containing the SHA-256 hex digest of the case-folded owner login. Keep the backend private. Use a trusted machine because local programs can supply proxy headers.

## Three ways in

1. **Explore a curve.** Pick **Invent a curve**, or choose **Find silhouettes** and generate nine. Pick one you like and change the vessel type. Set **Outline influence** to blend that curve with the preset. The classic teacup keeps its own profile. Choose Tea bowl to apply an outline at cup scale, then adjust dimensions.
2. **Follow a photo.** Choose **Photo** and a tightly cropped side view with a little space around the object. Check the gold trace. If it picks up shadows or texture, adjust the threshold, switch off sharp edges or trace one side. Start a free study or blend into the active form. The browser extracts 33 relative widths. Only these ratios enter the recipe. This is an interpretation of a silhouette, with no absolute scale or hidden-side reconstruction.
3. **Follow a surface.** Try Agate with a layer of Cut diamonds. Switch between Tea bowl, Formed box and Joined shells, or choose **Make a family**. The carving follows the form. Use **Saved → Use cut** to borrow one from another design. Plate relief goes on its upper face.

On a phone, **Browse** opens the shelves and variation modes. **Adjust** returns to the controls. Tap a dimension to type, drag a slider for a quick study, or lock it for variations. Form presets set their own proportions. Compare the actual extents above the model. Pick two Parent boxes to combine studies. **From my favorites** samples saved parameters. **History** keeps up to 100 steps in that browser, including revisited branches. Save favorites for access on other devices connected to the same server. **Make → Save editable recipe** exports one design as JSON.

## Work from a study

- The preview uses fired millimetres. The prototype STL is a hollow vessel with a closed mesh. Load as millimetres. The size display includes relief. Capacity, wall target, glazes and pooling are estimates.
- Set wet-to-fired linear shrinkage in **Build**. Wet exports divide fired lengths by one minus the shrinkage fraction. The initial setting is 12%. Verify with your own clay body.
- For slab work try a Formed box with four panels, low bow and zero twist. **Build → Unfold panels** generates full-size SVG patterns for the walls and base. Match seam letters and check the 50 mm bar at actual size. Orange areas estimate distortion. Start with paper. The layout uses an approximate neutral surface, excludes relief and overlap, and needs hand fitting for compound curvature. Panel forms are parametric shells, without arbitrary freehand slab placement.
- The wet profile SVG shows one outside section. The hump STL follows the interior. Choose an open form that can lift off. The three radial section pairs are geometry studies. They omit registration keys, release clearance, containment, locks and the pouring system. Inspect the actual draw and trim line in CAD before building a mold. A clean reverse-face check covers only the sampled outer wall. Inspect extreme dimensions for intersections and thin spots in a slicer.

## Development

`web/tea/form.mjs` drives previews and meshes. `legacy.mjs` preserves the original cup geometry. `surfaces.mjs` generates the shared relief fields. `make.mjs` develops fabrication studies and `photo.mjs` extracts the silhouette. The server serves a fixed asset list and a SQLite-backed favorites API.

Run `node --test tests/*.mjs` with a current Node installation and `python3 -m pytest tests` in a Python environment with pytest. Use `python3 tools/read_favorites.py` to list local saves or pass a design number for a JSON recipe.

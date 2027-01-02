# Sources and licences

## Shipped with the site

| Item | Source | Licence | Processing |
| --- | --- | --- | --- |
| Body mesh, rig, skin weights, shape targets | [MakeHuman / MPFB2](https://github.com/makehumancommunity/mpfb2) asset data | CC0 1.0 (the MPFB2 *code* is GPL and is not used) | `tools/build_body.py` blends the targets (young male 1.0, muscle/average weight 0.62, muscle/min weight 0.22), adds two forearm and upper-arm twist bones, assigns muscle regions and shorts, and writes `assets/body/` |
| three.js 0.188.0 | [mrdoob/three.js](https://github.com/mrdoob/three.js) | MIT (`vendor/three.LICENSE`) | Tree-shaken with esbuild from `tools/vendor-entry.js` |
| Movements, equipment geometry, still images, text | Kineframe | MIT | Authored in this repository |
| DM Sans, Manrope | [Google Fonts](https://github.com/google/fonts) | SIL Open Font License 1.1 (`assets/fonts/OFL-*.txt`) | Latin and Latin Extended files as Google Fonts serves them, hosted here |

Muscle regions are hand-placed shading on the surface. They are not anatomical segmentation.

## References

Exercise text is original wording. Each exercise lists the ACE Exercise Library or ExRx.net pages it was checked against, under "Sources and confidence". Limits of that checking:

- ExRx refuses automated requests, so its pages were confirmed to exist through search results rather than read in full.
- Face pull and cable pull-through have no confirmed dedicated reference page.
- Some reference pages show a variant (for example a forward lunge for the fixed-foot split squat, or a close-grip bench press). The exercise note says so where recorded.

Creator summaries in the training library link to the creators' own pages and videos with the date read. No paid program is reproduced, and no creator has reviewed or endorsed Kineframe.

## Animation approaches considered

| Candidate | Outcome |
| --- | --- |
| [Mesh2Motion](https://github.com/Mesh2Motion/mesh2motion-app) | CC0 assets, but its clip library had no squat, bench, curl, raise or row |
| [Desk Break](https://github.com/shlomorsh/desk-break) | MIT, mobility-focused; rigidly skinned mannequin without fingers or contact solving |
| [OpenGym3D](https://github.com/AssiamahS/opengym3d) | Informed the choice of a MakeHuman body; its Mixamo clips cannot be redistributed |
| Own pipeline (chosen) | Skinned CC0 body posed by authored movements with inverse kinematics, so hands, feet and cables stay in contact by construction |

No files from the rejected candidates are included.

# L-band radiometer Soil Moisture at NASA-GIST site

The public page of the L-band radiometer at the NASA-GIST Cal/Val site in Hampyeong, Korea, made by the GIST HydroAI Lab. It is shown at https://hydroai.net/data#radiometer.

The page opens with a virtual copy of the tower that scans the fields and the woods round it. Visitors turn it themselves and see what its antenna would receive at 1.4 GHz from the soil, the sky, the Sun and the Milky Way. **Everything on the page is calculated.** Measured brightness temperatures are not in this repository. If you would like to work with them, please write to us: https://www.hydroai.net/contact

| Path | What it is |
|---|---|
| `index.html`, `css/`, `js/` | The page. `js/model.js` calculates the signal, `js/astro.js` the places of the Sun, the Moon, the planets, the stars and the Milky Way, `js/world.js` draws the scene, and `js/found.js` finds the soil moisture from a simulated signal |
| `data/land/` | Terrain, colours and trees round the tower, from the drone and lidar surveys of the site. The far fields are simplified. `soil.webp` is a made-up map: the outlines of the fields are real, but the soil moisture and the water in the trees are invented for the demonstration and are not measurements |
| `data/daily.json` | When and where the real antenna looked during its latest day, in whole degrees. Renewed once a day |
| `steps/`, `media/` | Still pictures of the page, and the loops shown on hydroai.net. Both come from the simulation |
| `photos/` | Photographs by the lab: the tower, its antenna, a drone with an L-band radiometer. `tower-model.webp` is the 3D model drawn from the place where `tower.webp` was taken |
| `vendor/` | three.js r160 (MIT licence, see `vendor/three.LICENSE.txt`) |

To look at it on your own computer: `python3 -m http.server` in this folder, then open http://localhost:8000.

## Sources

- Soil: dielectric model of Mironov et al. (2009), Fresnel reflection, tau-omega model for the vegetation
- Soil moisture from the signal: soil moisture and opacity of the plants are found together from both polarizations, as in the dual channel algorithm of SMAP (Chaubell et al., 2020)
- Sky at 1.4 GHz: Stockert and Villa Elisa continuum surveys (Reich, Testori and co-workers)
- Water in the trees: made up with the equation of the SMAP mission for vegetation water content (NDVI, mixed forest)
- Stars: Bright Star Catalogue, 5th edition
- Satellites and drone in the loops: our own simplified 3D models, made after pictures published by NASA/JPL and ESA and photographs of a DJI Matrice 400. Sizes and distances are not to scale
- Planets: approximate elements published by JPL

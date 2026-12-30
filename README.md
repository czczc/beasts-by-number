# Beasts by number

A static web site: plain HTML, CSS and JavaScript with WebGL2. No build step, no libraries, no server code.

- **Try it:** open `index.html` in a browser.
- **Put it online:** upload this folder to any static host (GitHub Pages, Netlify, Cloudflare Pages, your own server).

| File | What it does |
|---|---|
| `core.js` | Turns the numbers into a skeleton, a skin and its weights. Also runs as a worker |
| `beasts.js` | The animals and breeds, codes, crossing, names |
| `move.js` | Paces, sitting, petting, springs for fur, ears and tails |
| `draw.js` | WebGL2 shaders and drawing: animals, meadow, sky, seasons, photos |
| `life.js` | Sounds and the family tree |
| `lang.js` | All words, in English and Chinese |
| `ui.js`, `index.html` | The page |

The family tree, kept animals and names are stored in each visitor's own browser.
The two typefaces come from Google Fonts; without a connection, system fonts are used.

Idea after [Anime Pilot](https://github.com/andrewtdiz/anime-pilot) by andrewtdiz.

## License

[MIT](LICENSE)

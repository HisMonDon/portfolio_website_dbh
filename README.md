# Portfolio

The portfolio of Chenyu Lu, live at [chenyu.lu](https://chenyu.lu).

It is a single page in plain TypeScript, built with Vite. The ball in the corner floats in a simulated block of water, and pushing it sends waves across the page.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page and most of its text. |
| `src/float/content.ts` | The projects: text, links, pictures and videos. |
| `src/float/stories.ts` | The longer text that opens under a project's video. |
| `src/float/float.css` | Colours, type and layout, in light and dark. |
| `src/float/water.ts` | The ball and the block of water. |
| `src/float/sea.ts` | The sea of dots. |
| `src/float/pictures.ts` | The ripples on pictures and videos. |
| `src/float/drop.ts` | The cursor. |

To add a real project video, replace `src/float/clips/<id>.mp4` and its first frame `<id>.jpg`, then set `placeholder: false` for that project in `content.ts`.

## Running it

Needs Node.js 22 or newer.

```bash
npm install
npm run dev      # local server
npm run build    # type check, then build to dist/
npm run lint
```

Pushes to `main` deploy to GitHub Pages. The previous site is on the `old-portfolio` branch.

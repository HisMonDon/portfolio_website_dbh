import { defineConfig, type Plugin } from 'vite'
import { PROJECTS } from './src/float/content.ts'

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/**
 * Writes the projects into the page itself, for crawlers and anyone else who does not run its scripts.
 * main.ts puts the videos in their place, from the same list.
 */
const projects = (): Plugin => ({
  name: 'projects',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) => html.replace('<!-- projects -->', () => PROJECTS.map((p) => `
          <div class="project">
            <div class="film"><img src="/src/float/clips/${p.id}.jpg" alt="${escape(p.shows)}" width="1280" height="720" loading="lazy" /></div>
            <h3>${escape(p.name)}</h3>${p.result ? `
            <p class="result">${escape(p.result)}</p>` : ''}
            <p>${escape(p.blurb)}</p>
            <p class="links">${p.links.map((l) => `<a href="${escape(l.href)}" target="_blank" rel="noopener">${escape(l.text)}</a>`).join(' ')}</p>
          </div>`).join('') + '\n        '),
  },
})

// Use relative asset URLs in production so the site works from GitHub Pages,
// a custom domain, or any other static host without path-specific rewrites.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? './' : '/',
  plugins: [projects()],
}))

import { defineConfig } from 'vite'

// Use relative asset URLs in production so the site works from GitHub Pages,
// a custom domain, or any other static host without path-specific rewrites.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? './' : '/',
}))

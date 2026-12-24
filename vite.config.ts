import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { paradigmIds, paradigms } from './src/data/paradigms'

const about = JSON.parse(readFileSync('package.json', 'utf8')) as { name: string; description: string; license: string; repository: { url: string } }
const source = about.repository.url.replace(/^git\+|\.git$/g, '')
const text = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;')

/**
 * What the document says before any script runs, to a reader without JavaScript and to a crawler that does not
 * run it: every paradigm in the registry, by its name, its domain, what it is and where it comes from. The lab
 * itself is drawn on canvases, which neither of them can read.
 */
const unscripted = `
      <main style="max-width: 44rem; margin: 0 auto; padding: 3rem 1.5rem; color: #e9e7e1; background: #0b0b0c; font: 16px/1.55 ui-sans-serif, system-ui, sans-serif;">
        <h1 style="font-size: 2.5rem; line-height: 1.1;">${about.name}</h1>
        <p style="margin: .75rem 0 0;">${text(about.description)}</p>
        <p style="margin: .75rem 0 0;">The lab draws each paradigm on a canvas and needs JavaScript to run. These are the plates it holds:</p>
        <ol>${paradigmIds.map((id) => `
          <li style="margin-top: 1rem;"><strong>${text(paradigms[id].name)}</strong>, ${text(paradigms[id].domain)}. ${text(paradigms[id].summary)} <em>${text(paradigms[id].lineage)}</em></li>`).join('')}
        </ol>
        <p style="margin-top: 2rem;">The source, and the contract for the next paradigm, are at <a style="color: inherit; text-decoration: underline;" href="${source}">${source.replace('https://', '')}</a>.</p>
      </main>
    `

export default defineConfig(({ mode }) => {
  const { VITE_SITE_URL: site, VITE_GOOGLE_SITE_VERIFICATION: google, VITE_BING_SITE_VERIFICATION: bing } = loadEnv(mode, '.', 'VITE_')
  const owner = Object.entries({ 'google-site-verification': google, 'msvalidate.01': bing }).filter(([, token]) => token)
  const home = site?.replace(/\/?$/, '/')
  return {
    base: './',
    server: { strictPort: true },
    // The page's lazy chunks need nothing loaded beside them, so Vite never writes a <link rel="modulepreload">
    // and its polyfill for one would ship in the largest script with nothing to do.
    build: { modulePreload: { polyfill: false } },
    plugins: [
      {
        // With the first import() Vite brings a preload helper into the first script, to fetch the CSS and the chunks a
        // lazy chunk needs before it runs. The lab's lazy chunks (the music, the install sheet and the slider guard)
        // import nothing but the first script and keep their styles in the lab's sheet, so the helper is the import
        // itself. The build fails if a lazy chunk ever needs more than that.
        name: 'bare-preload',
        apply: 'build',
        enforce: 'pre',
        load(id) {
          if (id === '\0vite/preload-helper.js') return 'export const __vitePreload = (load) => load()'
        },
        generateBundle(_, bundle) {
          for (const chunk of Object.values(bundle)) {
            if (chunk.type !== 'chunk' || !chunk.isDynamicEntry) continue
            const needs = [...chunk.viteMetadata?.importedCss ?? [], ...chunk.imports.filter((file) => !(bundle[file]?.type === 'chunk' && bundle[file].isEntry))]
            if (needs.length) this.error(`${chunk.fileName} needs ${needs.join(', ')} loaded first, which the bare preload helper does not do`)
          }
        },
      },
      react(),
      tailwindcss(),
      {
        name: 'pages-social-preview',
        transformIndexHtml(html) {
          if (!home) return html
          return {
            html: html.replaceAll('content="./og-preview.png"', `content="${new URL('og-preview.png', home).href}"`),
            tags: [{ tag: 'meta', attrs: { property: 'og:url', content: home }, injectTo: 'head' }],
          }
        },
      },
      {
        // For readers and crawlers that take the document as it is served: the plates in words, and, where the
        // build knows its address, that address as the canonical one, what the page is in schema.org's terms,
        // and a sitemap of its one page to hand to a search engine. Where the build is given the token Google's or
        // Bing's console issued to the site's owner, the page carries it, which is how that console knows the owner.
        name: 'static-document',
        transformIndexHtml() {
          const described = {
            '@context': 'https://schema.org',
            '@graph': [
              { '@type': 'WebSite', name: about.name, url: home, description: about.description },
              { '@type': 'SoftwareSourceCode', name: about.name, description: about.description, url: home, codeRepository: source, programmingLanguage: 'TypeScript', license: `https://spdx.org/licenses/${about.license}.html` },
            ],
          }
          return [
            // Without scripts the dev server serves no stylesheet, and the lab's own may be late: the page is the lab's ink either way.
            { tag: 'noscript', children: '<style>html, body { margin: 0; background: #0b0b0c; }</style>', injectTo: 'head' as const },
            { tag: 'noscript', children: unscripted, injectTo: 'body' as const },
            ...home ? [
              { tag: 'link', attrs: { rel: 'canonical', href: home }, injectTo: 'head' as const },
              { tag: 'script', attrs: { type: 'application/ld+json' }, children: JSON.stringify(described), injectTo: 'head' as const },
            ] : [],
            ...owner.map(([name, content]) => ({ tag: 'meta', attrs: { name, content }, injectTo: 'head' as const })),
          ]
        },
        generateBundle() {
          if (!home) return
          this.emitFile({
            type: 'asset',
            fileName: 'sitemap.xml',
            source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${home}</loc></url></urlset>\n`,
          })
        },
      },
      {
        // The offline shell: src/sw.js, told which cache this build is and what to put in it first.
        name: 'offline-shell',
        apply: 'build',
        enforce: 'post',
        generateBundle(_, bundle) {
          const files = Object.keys(bundle).filter((file) => /\.(html|js|css)$/.test(file)).sort()
          const build = createHash('sha256')
          for (const file of files) {
            const output = bundle[file]
            build.update(output.type === 'chunk' ? output.code : output.source)
          }
          // A first visit fetches its fonts before the worker controls the page, so they would never pass through
          // it: the Latin faces every paradigm is set in go into the cache with the build, for a page opened
          // offline. Fontsource names each file by its subset; latin-ext and the other scripts are left to the network.
          const fonts = Object.keys(bundle).filter((file) => /-latin-(?!ext-)[^/]*\.woff2$/.test(file)).sort()
          const precache = ['./', ...files.filter((file) => file !== 'index.html'), ...fonts]
          this.emitFile({
            type: 'asset',
            fileName: 'sw.js',
            source: `const CACHE = 'broke-glass-${build.digest('hex').slice(0, 12)}'\nconst PRECACHE = ${JSON.stringify(precache)}\n${readFileSync('src/sw.js', 'utf8')}`,
          })
        },
      },
    ],
  }
})

import { build } from 'esbuild'
await build({
  entryPoints: ['visualization/anatomy-src.js'],
  bundle: true,
  minify: true,
  format: 'esm',
  outfile: 'visualization/anatomy.js',
  legalComments: 'inline',
  banner: { js: '/* Bundled Three.js under MIT. See THREE-LICENSE.txt */' },
})

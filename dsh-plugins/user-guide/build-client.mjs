// Builds the guide client bundle from source with the esbuild compiler shipped
// beside the selected DSH runtime. The DSH module loader expects one CJS file
// wrapped as a window.__ModuleLoader__ entry.
import { readJSON, ensureDir, fullPath, isFile, isMainModule } from '../../scripts/lib/build-util.mjs'
import { parseBuilderArgs } from '../../scripts/lib/client-build.mjs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export async function buildClient({ upstream = '', runtimePackages = '', output = '' } = {}) {
  const source = fullPath(dirname(fileURLToPath(import.meta.url)))
  const repository = fullPath(join(source, '..', '..'))
  upstream = fullPath(upstream || join(repository, '.research/upstream/deepseek-harness'))
  const target = output ? fullPath(output) : join(source, 'lib')
  const manifest = await readJSON(join(source, 'package.json'))
  const modules = runtimePackages ? fullPath(runtimePackages) : join(upstream, 'node_modules')
  const esbuildRoot = join(modules, 'esbuild')
  if (!await isFile(join(esbuildRoot, 'package.json'))) {
    throw new Error(`esbuild is unavailable for the guide client build: ${esbuildRoot}`)
  }
  const { build } = createRequire(join(esbuildRoot, 'package.json'))(esbuildRoot)
  await ensureDir(target)
  await build({
    absWorkingDir: source,
    entryPoints: ['src/client.ts'],
    outfile: join(target, 'client.js'),
    bundle: true,
    platform: 'browser',
    format: 'cjs',
    target: 'es2022',
    jsx: 'automatic',
    minify: true,
    external: ['react', 'react/*'],
    define: { 'process.env.NODE_ENV': '"production"' },
    banner: { js: `window.__ModuleLoader__.load({ id: ${JSON.stringify(manifest.name)}, factory: (require) => { var module = { exports: {} }; var exports = module.exports;` },
    footer: { js: 'return module.exports; } });' },
    logLevel: 'warning',
  })
  console.log('Built the EduAgent guide client module from source.')
}

if (isMainModule(import.meta.url)) {
  const { upstream, runtimePackages, output } = parseBuilderArgs()
  await buildClient({ upstream, runtimePackages, output })
}

import {build} from 'esbuild';
import {writeFile} from 'node:fs/promises';
// The chart runtime is a single local IIFE; it never loads a network asset.
// Bundling it keeps Host previews, live frames and standalone exports identical.
const bundle = await build({entryPoints: ['src/chart-runtime.js'], bundle: true, write: false, minify: true, format: 'iife', globalName: '__MotionCharts', platform: 'browser', target: 'es2022', legalComments: 'none'});
await writeFile('lib/chart-runtime-bundle.js', '// Generated from the Motion UI chart preset runtime.\nexport const CHART_RUNTIME=' + JSON.stringify(bundle.outputFiles[0].text) + ';\n');

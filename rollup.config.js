import terser from '@rollup/plugin-terser'
import resolve from '@rollup/plugin-node-resolve'
import commonjs from '@rollup/plugin-commonjs'
import rpt2 from 'rollup-plugin-typescript2'

// rpt2's default include glob '*.ts+(|x)' no longer matches with
// picomatch >= 2.3.2, which silently skips every .ts file.
const typescript = () => rpt2({ include: ['*.ts', '**/*.ts'] })

// `require('rokka')` has to return the factory function itself, as it did
// before the named `Rokka` export was added in 3.17.0. The named exports stay
// available as properties of it.
const commonjsFactoryExport = `
module.exports = Object.assign(exports.default, exports);
Object.defineProperty(module.exports, '__esModule', { value: true });`

export default [
  {
    input: 'src/index.umd.ts',
    output: {
      file: 'dist/index.umd.min.js',
      format: 'umd',
      name: 'rokka',
      sourcemap: true,
      exports: 'default',
      globals: {
        'form-data': 'FormData',
        'cross-fetch': 'fetch',
      },
    },

    plugins: [
      typescript(),
      commonjs(),
      resolve(),
      terser({
        //        include: [/^.+\.min\.js$/],
        output: {
          comments: false,
        },
      }),
    ],
    external: ['cross-fetch', 'form-data'],
  },
  {
    input: 'src/index.ts',
    output: [
      {
        file: 'dist/index.esm.js',
        format: 'esm',
        exports: 'named',
      },
      {
        file: 'dist/index.js',
        format: 'cjs',
        exports: 'named',
        outro: commonjsFactoryExport,
      },
    ],

    plugins: [typescript(), commonjs({}), resolve()],
    external: [
      'cross-fetch',
      'form-data',
      'simple-js-sha2-256',
    ],
  },
]

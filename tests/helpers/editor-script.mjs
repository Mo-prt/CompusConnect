import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const result=await build({entryPoints:[fileURLToPath(new URL('../../src/editor.mjs',import.meta.url))],bundle:true,write:false,platform:'browser',format:'iife',target:'es2022'});
export const editorScript=result.outputFiles[0].text;

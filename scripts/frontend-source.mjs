import fs from 'node:fs/promises';

// esbuild supplies native filesystem paths: both Windows and POSIX separators
// must match. Only the five browser scripts are embedded as text; dependencies
// such as pdf-lib must retain the normal JavaScript loader.
export const frontendSourcePlugin={
  name:'frontend-source',
  setup(bundle){
    bundle.onLoad({filter:/[\\/]src[\\/](app|spaces|experience|theme|academic)\.js$/},async({path})=>({
      contents:await fs.readFile(path,'utf8'),
      loader:'text',
    }));
  },
};

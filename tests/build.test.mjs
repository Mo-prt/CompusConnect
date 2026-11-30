import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {frontendSourcePlugin} from '../scripts/frontend-source.mjs';

function loader(){
  let filter,load;
  frontendSourcePlugin.setup({onLoad(options,callback){filter=options.filter;load=callback}});
  return{filter,load};
}
test('the browser script loader matches Windows and POSIX paths, including spaces',()=>{
  const {filter}=loader();
  for(const name of ['app','experience','theme','spaces','academic']){
    assert.ok(filter.test('/workspace/Campus Connect/src/'+name+'.js'));
    assert.ok(filter.test('C:\\Users\\ORIGINAL SHOP\\Desktop\\CompusConnect\\src\\'+name+'.js'));
    assert.ok(filter.test('D:\\work/CampusConnect/src\\'+name+'.js'));
  }
  for(const file of ['/repo/node_modules/pdf-lib/es/index.js','C:\\repo\\node_modules\\pdf-lib\\es\\index.js','/repo/src/editor.mjs','/repo/worker/api.mjs'])assert.equal(filter.test(file),false,file);
});
test('browser scripts are exported as source text without requiring a JavaScript default export',async()=>{
  const root=await fs.mkdtemp(path.join(tmpdir(),'campus-build-'));
  try{
    const file=path.join(root,'src','app.js'),source="document.getElementById('app').textContent='CampusConnect';\n";
    await fs.mkdir(path.dirname(file));await fs.writeFile(file,source);
    const {filter,load}=loader();assert.ok(filter.test(file));const result=await load({path:file});
    assert.equal(result.loader,'text');assert.equal(result.contents,source);
  }finally{await fs.rm(root,{recursive:true,force:true})}
});

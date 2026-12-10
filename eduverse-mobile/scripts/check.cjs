const ts = require(require('child_process').execSync('npm root -g').toString().trim() + '/typescript');
const fs = require('fs'), path = require('path');
const root = process.argv[2];
const pkg = JSON.parse(fs.readFileSync(path.join(root,'package.json')));
const deps = new Set(Object.keys(pkg.dependencies||{}).concat(Object.keys(pkg.devDependencies||{})));
const builtin = new Set(['react','react-native']);
function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);}
const files = walk(path.join(root,'src')).concat(['App.js','index.js'].map(f=>path.join(root,f))).filter(f=>/\.(js|jsx)$/.test(f));
let syntax=0; const missingPkgs={}; const unresolved=[];
for (const f of files) {
  const src = fs.readFileSync(f,'utf8');
  const out = ts.transpileModule(src,{fileName:f+'x',reportDiagnostics:true,compilerOptions:{jsx:ts.JsxEmit.Preserve,target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext}});
  for (const d of out.diagnostics||[]) { syntax++; const {line}=d.file.getLineAndCharacterOfPosition(d.start); console.log('SYNTAX',path.relative(root,f),line+1,ts.flattenDiagnosticMessageText(d.messageText,'\n')); }
  for (const m of src.matchAll(/(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|import\s+['"]([^'"]+)['"]|require\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    const spec = m[1]||m[2]||m[3];
    if (spec.startsWith('.')) {
      const base = path.resolve(path.dirname(f),spec);
      const ok = ['','.js','.jsx','.json','/index.js'].some(e=>fs.existsSync(base+e)&&fs.statSync(base+e).isFile());
      if(!ok) unresolved.push(path.relative(root,f)+' -> '+spec);
    } else if (spec!=='@env') {
      const name = spec.startsWith('@')?spec.split('/').slice(0,2).join('/'):spec.split('/')[0];
      if(!deps.has(name)) (missingPkgs[name]=missingPkgs[name]||[]).push(path.relative(root,f));
    }
  }
}
console.log('\nsyntax errors:',syntax);
console.log('\nUNRESOLVED relative imports:\n'+unresolved.join('\n'));
console.log('\nIMPORTED BUT NOT IN package.json:'); for(const[k,v]of Object.entries(missingPkgs)) console.log(' ',k,'<-',v.slice(0,3).join(', '));

import fs from 'node:fs/promises';
import path from 'node:path';
const types={'.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.html':'text/html;charset=utf-8','.ttf':'font/ttf','.txt':'text/plain;charset=utf-8','.webp':'image/webp','.mp3':'audio/mpeg'};
const assets={};
async function collect(dir){
 for(const entry of await fs.readdir(dir,{withFileTypes:true})){
  const file=path.join(dir,entry.name);
  if(entry.isDirectory())await collect(file);
  else assets['/'+path.relative('public',file)]=[types[path.extname(file)],(await fs.readFile(file)).toString('base64')];
 }
}
await collect('public');
await fs.mkdir('dist/server',{recursive:true});
await fs.mkdir('dist/.openai',{recursive:true});
await fs.copyFile('.openai/hosting.json','dist/.openai/hosting.json');
const sources=['public/links.js','public/lyric-match.js','catalog.mjs','open-audio.mjs','video-catalog.mjs','worker.mjs'];
const worker=(await Promise.all(sources.map(file=>fs.readFile(file,'utf8')))).join('\n');
await fs.writeFile('dist/server/index.js','const assets='+JSON.stringify(assets)+';\n'+worker);
// Avoid bundling the audio, images and fonts into the Vercel function.
await fs.writeFile('dist/server/api.js','const assets={};\n'+worker);

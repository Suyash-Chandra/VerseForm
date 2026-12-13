import http from 'node:http';
import worker from '../dist/server/index.js';
const i=process.argv.indexOf('--port'),port=i<0?Number(process.env.PORT||5173):+process.argv[i+1];
http.createServer(async(req,res)=>{try{const r=await worker.fetch(new Request('http://localhost'+req.url,{method:req.method,headers:req.headers}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))}catch{res.writeHead(500);res.end()}}).listen(port,'0.0.0.0');

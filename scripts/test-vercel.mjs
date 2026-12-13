import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import handler from '../api/[endpoint].js';

const server=createServer(handler).listen(0,'127.0.0.1');
await once(server,'listening');
try {
  for(const [path,status] of [['search?q=a',400],['track?id=invalid',400],['playlist?id=invalid',400],['unknown',404],['lyrics?title=Coffee&artist=Josh+Woodward',200]]){
    const response=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path);
    assert.equal(response.status,status,path);
    assert.match(response.headers.get('content-type'),/^application\/json/);
    const data=await response.json();
    if(status===200)assert.equal(data.title,'Coffee');
    else assert.ok(data.error);
  }
  console.log('Vercel API routing, query parameters and JSON errors passed.');
} finally {server.close()}

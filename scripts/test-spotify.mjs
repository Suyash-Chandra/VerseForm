// Simulate the player boundary and verify the real queue and source selection.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=file=>readFileSync(new URL('../public/'+file+'.js',import.meta.url),'utf8');
const id='0VjIjW4GlUZAMYd2vXMi3b';
const rows=['One','Two','Three'].map((title,i)=>({title,artist:'Artist',id:String(i).repeat(22),duration:195}));
const requests=[],played=[],handlers={},ui={};
const noop=()=>{};
const element=()=>({append:noop,replaceChildren:noop,setAttribute:noop,addEventListener:noop});
let seq=0;
const ctx={
 URL,URLSearchParams,AbortSignal,location:new URL('https://example.org/'),demo:{},afterglow:{},
 $:key=>ui[key]??=element(),make:element,window:{addEventListener:(k,v)=>handlers[k]=v},
 finishSpotifyImport:async()=>null,chooseVideo:noop,dialog:{open:false},videoRequest:0,
 feedback:noop,renderSong:noop,refreshControls:noop,requestNumber:0,
 startRequest(){ctx.requestNumber=++seq;return {number:seq,signal:new AbortController().signal}},
 async api(path){
  requests.push(path);
  if(path.startsWith('/api/track?'))return {title:'Single',artists:['Artist']};
  if(path.startsWith('/api/playlist?'))return {tracks:rows,name:'Test'};
  if(path.startsWith('/api/video?')){
   const title=new URL(path,'https://example.org').searchParams.get('title');
   return {videos:title==='Two'?[]:[{id:'YT-'+title}]};
  }
  throw Error('Unexpected source '+path);
 },
 connectVideo(video,row,play){assert(play);played.push(video)}
};
vm.createContext(ctx);
vm.runInContext(read('links')+'\n'+read('stage')+'\nloadSheet=()=>{};',ctx);
async function paste(link){
 ui['#query'].value=link;
 await ui['#lookup'].onsubmit({preventDefault:noop});
 await new Promise(resolve=>setImmediate(resolve));
}
await paste('https://open.spotify.com/intl-in/track/'+id+'?si=abc');
await paste('https://open.spotify.com/playlist/37i9dQZF1DX0ieekvzt1Ic');
ctx.prepareNextVideo();
handlers.stageended();
await new Promise(resolve=>setImmediate(resolve));
assert.deepEqual(played,['YT-Single','YT-One','YT-Three']);
assert.equal(requests.filter(p=>p.startsWith('/api/video?')).length,4);
assert(!requests.some(p=>p.includes('stage-audio')));
assert(rows[1].unavailable);
const clock={videoClock:{getCurrentTime:()=>25},$:()=>({value:2.5})};
vm.runInNewContext(read('video-source').match(/function videoTime\(\).*$/m)[0],clock);
assert.equal(clock.videoTime(),22500);
console.log('Spotify track, playlist, next-track preload, unavailable skip and YouTube timing passed.');

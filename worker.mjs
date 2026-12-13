function json(body,status=200){return Response.json(body,{status,headers:{'Cache-Control':status===200?'public, max-age=900':'no-store'}})}
async function resolve(raw){
 if(!raw||!isShort(raw))return json({error:'Invalid Spotify share link'},400);
 let url=spotifyUrl(raw);
 for(let step=0;step<6;step++){
  const ref=parseMedia(url.href);
  if(ref)return json(ref);
  if(!isShort(url.href))break;
  const result=await fetch(url.href,{redirect:'manual',signal:AbortSignal.timeout(3000)});
  const location=result.headers.get('location');if(!location)break;
  url=new URL(location,url);
  for(const key of ['$canonical_url','$desktop_url','link','~referring_link']){
   const dest=url.searchParams.get(key);const ref=dest&&parseMedia(dest);if(ref)return json(ref);
  }
 }
 return json({error:'Unresolved track link'},422);
}
export default {async fetch(request,env={}){
 const url=new URL(request.url);
 if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});
 try{
  if(url.pathname==='/api/resolve')return await resolve(url.searchParams.get('url'));
  if(url.pathname==='/api/stage-audio'){
   const title=url.searchParams.get('title')||'',artist=url.searchParams.get('artist')||'';
   if(!title||!artist||title.length>350||artist.length>250)return json({error:'A title and artist are required.'},400);
   try{return json(await findOpenRecording(title,artist,Number(url.searchParams.get('duration'))||0))}catch{return json(null)}
  }
  if(url.pathname==='/api/video'){
   const q=url.searchParams.get('q')?.trim();
   if(q){
    if(q.length>250)return json({error:'Shorten the search.'},400);
    return json({choices:await manualVideos(q)});
   }
   const title=(url.searchParams.get('title')||'').trim(),artist=(url.searchParams.get('artist')||'').trim();
   if(!title||!artist||title.length>350||artist.length>500)return json({error:'Enter a track and artist.'},400);
   const choices=await findVideo(title,artist,env,Number(url.searchParams.get('duration'))||0);const videos=choices.filter(x=>x.auto);return json({video:videos[0]||null,videos,choices});
  }
  if(url.pathname==='/api/spotify-client')return json({clientId:env.SPOTIFY_CLIENT_ID||''});
  if(url.pathname==='/api/video-info'){
   const id=url.searchParams.get('id')||'';if(!/^[\w-]{11}$/.test(id))return json({error:'Invalid video.'},400);
   const r=await getRemote('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent('https://www.youtube.com/watch?v='+id));
   if(!r.ok)return json({error:'Video details are unavailable.'},404);
   const v=await r.json();return json({title:v.title||'Linked video',artist:v.author_name||''});
  }
  if(url.pathname==='/api/features'){
   const id=url.searchParams.get('id');
   if(!/^[A-Za-z0-9]{22}$/.test(id||''))return json({error:'Invalid track'},400);
   const r=await getRemote('https://api.reccobeats.com/v1/audio-features?ids='+id,12000);
   if(!r.ok)return json(null);
   const row=(await r.json()).content?.find(x=>parseTrack(x.href||'')===id);
   return json(row?Object.fromEntries(['energy','tempo','acousticness','danceability','valence','speechiness'].filter(k=>Number.isFinite(row[k])).map(k=>[k,row[k]])):null);
  }
  if(url.pathname==='/api/playlist'){
   const id=url.searchParams.get('id');
   if(!/^[a-zA-Z0-9]{22}$/.test(id||''))return json({error:'Invalid playlist'},400);
   const list=await spotifyMetadata('playlist',id).catch(()=>null);
   return list?json(list):json({error:'Spotify did not return a public track list.'},404);
  }
  if(url.pathname==='/api/track'){
   const id=url.searchParams.get('id');if(!id||!/^[A-Za-z0-9]{22}$/.test(id))return json({error:'Invalid track'},400);
   const track=await spotifyMetadata('track',id).catch(()=>null)||await lookupTrack(id);
   return track?json(track):json({error:'This recording is missing from the link catalog. Search by title and artist.'},404);
  }
  if(url.pathname==='/api/lyrics'){
   const title=url.searchParams.get('title')||'', artists=url.searchParams.getAll('artist').filter(Boolean),duration=Number(url.searchParams.get('duration'))||0;
   if(!title||!artists.length||title.length>400||artists.length>30||artists.some(a=>a.length>200))return json({error:'A title and artist are required.'},400);
   if(standard(title)==='coffee'&&artists.some(a=>standard(a)==='josh woodward')&&(!duration||Math.abs(duration-174)<5))return json(coffeeRecord);
   const result=await matchLyrics({title,artists,duration});return result?json(result):json({error:'No matching lyrics found for this recording.'},404);
  }
  if(url.pathname==='/api/search'){
   const q=(url.searchParams.get('q')||'').trim();if(q.length<2||q.length>250)return json({error:'Enter a title and artist.'},400);
   const seen=new Set(),hits=[];
   for(const r of (await lyricSearch({q})).sort((a,b)=>Number(timedSheet(b))-Number(timedSheet(a)))){
    if(!r.instrumental&&!r.plainLyrics&&!r.syncedLyrics)continue;
    const sig=[r.trackName,r.artistName,r.albumName,Math.round(r.duration)].join('|');
    if(seen.has(sig))continue;seen.add(sig);
    hits.push({timed:timedSheet(r),id:r.id,title:r.trackName,artist:r.artistName,album:r.albumName,duration:r.duration});
    if(hits.length===20)break;
   }return json(hits);
  }
  if(url.pathname==='/api/record'){
   const id=url.searchParams.get('id');if(!/^\d{1,14}$/.test(id||''))return json({error:'Invalid lyric record.'},400);
   const r=await getRemote('https://lrclib.net/api/get/'+id);return r.ok?json(record(await r.json())):json({error:'Lyrics could not be loaded.'},r.status===404?404:502);
  }
 }catch(err){return json({error:err.message?.startsWith('Lyrics service')?err.message:'The catalog took too long to respond. Please retry.'},502)}
 const asset=assets[['/','/playlist/studio','/song/coffee'].includes(url.pathname)?'/index.html':url.pathname];
 if(!asset||!Array.isArray(asset))return new Response('Not found',{status:404});
 const [mime,b64]=asset;
 const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
 const headers={'Content-Type':mime,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'};
 if(mime==='audio/mpeg'){
  headers['Accept-Ranges']='bytes';
  const range=request.headers.get('Range')?.match(/^bytes=(\d*)-(\d*)$/);
  if(range&&(range[1]||range[2])){
   const start=range[1]?Number(range[1]):Math.max(0,bytes.length-Number(range[2]));
   const end=range[1]&&range[2]?Math.min(Number(range[2]),bytes.length-1):bytes.length-1;
   if(start>end||start>=bytes.length)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+bytes.length}});
   headers['Content-Range']='bytes '+start+'-'+end+'/'+bytes.length;headers['Content-Length']=String(end-start+1);
   return new Response(request.method==='HEAD'?null:bytes.subarray(start,end+1),{status:206,headers});
  }
  headers['Content-Length']=String(bytes.length);
 }
 return new Response(request.method==='HEAD'?null:bytes,{headers});
}};

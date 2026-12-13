const client = 'Verseform/2.0 (https://verseform-lyric-studio.timelessamity32.chatgpt.site)';
const getRemote = (url,ms=12000) => fetch(url,{headers:{'User-Agent':client},signal:AbortSignal.timeout(ms)});
function unescapeMeta(s){
 const entities={quot:'"',apos:"'",amp:'&',lt:'<',gt:'>',nbsp:' '};
 return s.replace(/&(#x[\da-f]+|#\d+|quot|apos|amp|lt|gt|nbsp);/gi,(original,key)=>{
  if(key[0]!=='#')return entities[key]??original;
  const code=key[1].toLowerCase()==='x'?parseInt(key.slice(2),16):Number(key.slice(1));
  return code>0&&code<=0x10ffff?String.fromCodePoint(code):original;
 });
}
async function lookupTrack(id){
 try{
  const response=await getRemote('https://api.reccobeats.com/v1/track?ids='+id,12500);
  if(response.ok){
   const data=await response.json(),r=data.content?.find(x=>parseTrack(x.href||'')===id);
   if(r?.trackTitle&&r.artists?.length)return {title:r.trackTitle,artists:r.artists.map(a=>a.name).filter(Boolean),duration:r.durationMs/1000||0};
  }
 }catch{}
 // The public Songlink landing page supplies an Open Graph title when the identifier
 // is absent from ReccoBeats. The retired Songlink API is not required.
 const response=await getRemote('https://song.link/s/'+id,12000);
 if(!response.ok)return null;
 const html=await response.text(),tag=html.match(/<meta\b[^>]*property=["']og:title["'][^>]*>/i)?.[0];
 const raw=tag?.match(/content=(["'])(.*?)\1/is)?.[2];
 if(!raw)return null;
 const label=unescapeMeta(raw),cut=label.lastIndexOf(' by ');
 if(cut<1)return null;
 return {title:label.slice(0,cut),artists:label.slice(cut+4).split(/,\s*/),duration:0};
}
const standard = s=>String(s||'').normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const baseTitle=s=>standard(s.replace(/\s*[(\[]\s*(?:from\s+|feat\.?\s+|ft\.?\s+)[^\])]+[\])]/gi,'').replace(/\s*[-–]\s*from\s+.+$/i,''));
async function lyricSearch(fields){
 const r=await getRemote('https://lrclib.net/api/search?'+new URLSearchParams(fields),6500);
 if(!r.ok)throw new Error(r.status===429?'Lyrics service is busy. Try again shortly.':'Lyrics service is temporarily unavailable.');
 const records=await r.json();return Array.isArray(records)?records:[];
}

function record(row){return lyricRecord(row)}
async function matchLyrics(track){
 let primary,error;
 try{primary=await lookupSheets(track,lyricSearch)}catch(e){error=e}
 if(primary)return primary;
 const artist=track.artists[0],title=lyricTitle(track.title);
 if(artist&&title&&![artist,title].some(x=>['.','..'].includes(x))){
  try{
   const response=await getRemote('https://api.lyrics.ovh/v1/'+encodeURIComponent(artist)+'/'+encodeURIComponent(title),5000);
   if(response.ok){
    const plain=(await response.json()).lyrics?.trim();
    if(plain)return {provider:'lyrics.ovh',artist,title,plain,timed:'',duration:track.duration||0};
   }
  }catch{}
 }
 if(error)throw error;
 return null;
}

// Read public song metadata only. Never pass Spotify streams or previews to the player.
async function spotifyMetadata(type,id){
 if(!['playlist','track'].includes(type)||!/^\w{22}$/.test(id))return null;
 const response=await getRemote('https://open.spotify.com/embed/'+type+'/'+id,8000);
 if(!response.ok)return null;
 const html=await response.text();
 const data=html.match(/<script\b[^>]*\bid=["']__NEXT_DATA__["'][^>]*>(.*?)<\/script>/s)?.[1];
 if(!data)return null;
 const entity=JSON.parse(data).props?.pageProps?.state?.data?.entity;
 if(entity?.uri!=='spotify:'+type+':'+id)return null;
 const tracks=[];
 for(const item of type==='track'?[entity]:(entity.trackList||[])){
  const trackId=parseTrack(item.uri||'');
  const title=item.title?.trim();
  const artists=item.artists?.map(a=>a.name).filter(Boolean)||[];
  const artist=artists.join(', ')||item.subtitle?.trim();
  if(!trackId||!artist||!title)continue;
  tracks.push({type:'track',id:trackId,title,artist,artists:artists.length?artists:[artist],duration:Math.round(Number(item.duration)||0)/1000});
 }
 if(type==='track')return tracks[0]||null;
 return tracks.length?{name:entity.title,tracks,possiblyPartial:entity.trackList.length>=50||tracks.length<entity.trackList.length}:null;
}

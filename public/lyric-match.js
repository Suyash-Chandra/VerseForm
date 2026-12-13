// Shared by the hosted catalog and the browser retry path.
function lyricKey(value){
 return String(value||'').normalize('NFKD').toLowerCase()
  .replace(/(\p{Script=Latin})\p{M}+/gu,'$1').normalize('NFC')
  .replace(/[^\p{L}\p{N}\p{M}]+/gu,' ').trim();
}
function lyricTitle(value){
 return String(value||'').replace(/\s*[(\[]\s*(?:from\b|feat\.?\s|ft\.?\s|with\s|official\b|lyrics?\b|lyrical\b|audio\b|video\b|prod\.)[^)\]]*[)\]]/gi,'')
  .replace(/\s+[-–—]\s+(?:from\b|original motion picture|official\b|lyrics?\b|lyrical\b|remaster(?:ed)?\b|\d{4} remaster).*$/i,'')
  .replace(/\s+(?:feat\.?|ft\.?)\s+.+$/i,'').replace(/\s+/g,' ').trim();
}
function timedSheet(row){
 const times=new Set();
 for(const line of (row.syncedLyrics||'').split('\n')){
  if(!line.replace(/\[[^\]]*\]/g,'').trim())continue;
  for(const m of line.matchAll(/\[(\d{1,3}):([0-5]\d)(?:[.:](\d{1,3}))?\]/g)){
   times.add((+m[1]*60 + +m[2])*1000 + Number((m[3]||'').padEnd(3,'0')));
  }
  if(times.size>=2)return true;
 }
 return false;
}
function lyricCredits(artists){
 return [...new Set(artists.flatMap(a=>[a,...a.split(/\s*(?:,|;|&|×|\s+x\s+|\s+feat\.?\s+|\s+ft\.?\s+)\s*/i)]).map(a=>a.trim()).filter(Boolean))];
}
function equivalentSpelling(a,b){
 if(a===b)return true;
 if(a.length<5||b.length<5||!(/^[a-z ]+$/.test(a+b)))return false;
 const compact=s=>s.replace(/ /g,'').replace(/([aeiou])\1+/g,'$1');
 return compact(a)===compact(b);
}
function lyricScore(track,row){
 const title=lyricKey(lyricTitle(track.title)),other=lyricKey(lyricTitle(row.trackName));
 if(!title||!other)return -1;
 const credits=lyricCredits(track.artists).map(lyricKey).filter(Boolean);
 const candidate=' '+lyricKey(row.artistName)+' ';
 const matched=credits.some(a=>candidate.includes(' '+a+' '));
 const delta=track.duration&&row.duration?Math.abs(track.duration-row.duration):null;
 const close=delta!=null&&delta<=3;
 const exact=title===other;
 if(!exact){
  const variant=/\b(remix|live|acoustic|cover|slowed|sped up|reprise|instrumental|karaoke|unplugged|version|lofi|lo fi)\b/;
  if(variant.test(title)||variant.test(other)||!matched)return -1;
  const suffix=lyricKey(lyricTitle(row.trackName).replace(/\s+(?:[-–—]\s+.*|\(.*\))$/,''));
  if(!equivalentSpelling(title,other)&&!(close&&suffix===title))return -1;
 }
 if(!matched||delta!=null&&delta>12)return -1;
 return (candidate.trim()===lyricKey(track.artists[0])?4:0)+(exact?40:30)+(close?10:0)+(timedSheet(row)?24:row.plainLyrics?.trim()?5:0)-Math.min(12,delta||0);
}
function lyricRecord(row){
 return {id:row.id,title:row.trackName,artist:row.artistName,album:row.albumName,duration:row.duration||0,instrumental:!!row.instrumental,plain:row.plainLyrics||'',timed:timedSheet(row)?row.syncedLyrics:''};
}
function rankedLyrics(track,rows){
 return rows.filter(r=>r?.trackName&&(r.plainLyrics?.trim()||timedSheet(r)||r.instrumental))
  .map(row=>({row,score:lyricScore(track,row)})).filter(r=>r.score>=0).sort((a,b)=>b.score-a.score);
}
async function lookupSheets(track,search){
 const title=lyricTitle(track.title)||track.title;
 const credits=lyricCredits(track.artists);
 const requests=[{track_name:title,artist_name:credits[0]},{track_name:title}];
 const seen=new Set(),rows=[];
 let successes=0,failure;
 async function gather(query){
  const key=JSON.stringify(query);
  if(seen.has(key))return;
  seen.add(key);
  try{
   const data=await search(query);
   if(!Array.isArray(data))throw Error('Lyrics service returned an invalid result.');
   rows.push(...data);successes++;
  }catch(err){failure=err}
 }
 await Promise.all(requests.map(gather));
 let best=rankedLyrics(track,rows)[0]?.row;
 if(!best||!timedSheet(best)){
  const more=[{q:title+' '+credits[0]}];
  if(credits[1])more.push({track_name:title,artist_name:credits[1]});
  else if(title!==track.title)more.push({track_name:track.title});
  if(failure?.message?.includes('busy')!==true)await Promise.all(more.map(gather));
  best=rankedLyrics(track,rows)[0]?.row;
 }
 if(best)return lyricRecord(best);
 if(!successes||failure)throw failure||Error('Lyrics service is temporarily unavailable.');
 return null;
}

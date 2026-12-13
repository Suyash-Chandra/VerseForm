// Playlist import uses an owner's authorized, read-only Spotify account.
const spotifyScope='playlist-read-private playlist-read-collaborative';
const pkceKey='verseform.playlist.authorization';
const redirectUri=location.origin+'/';
const base64url=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
async function beginSpotifyImport(clientId,id){
 if(!/^[a-f0-9]{32}$/i.test(clientId))throw Error('Enter the Spotify app’s 32-character public client ID.');
 const verifier=base64url(crypto.getRandomValues(new Uint8Array(48)));
 const state=base64url(crypto.getRandomValues(new Uint8Array(24)));
 const challenge=base64url(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
 sessionStorage.setItem(pkceKey,JSON.stringify({clientId,id,state,verifier,at:Date.now()}));
 const params=new URLSearchParams({client_id:clientId,response_type:'code',redirect_uri:redirectUri,scope:spotifyScope,state,code_challenge_method:'S256',code_challenge:challenge});
 location.assign('https://accounts.spotify.com/authorize?'+params);
}
async function finishSpotifyImport(){
 const params=new URLSearchParams(location.search);
 if(!params.has('code')&&!params.has('error'))return null;
 const pending=JSON.parse(sessionStorage.getItem(pkceKey)||'null');
 sessionStorage.removeItem(pkceKey);history.replaceState({},'',location.pathname);
 if(!pending||pending.state!==params.get('state')||Date.now()-pending.at>900000)throw Error('The Spotify connection expired. Start the import again.');
 if(params.has('error'))throw Error('Spotify access was declined. Paste a copied track list to build the queue.');
 const r=await fetch('https://accounts.spotify.com/api/token',{method:'POST',body:new URLSearchParams({client_id:pending.clientId,grant_type:'authorization_code',code:params.get('code'),redirect_uri:redirectUri,code_verifier:pending.verifier})});
 if(!r.ok)throw Error('Spotify did not authorize this playlist import.');
 const {access_token}=await r.json();
 const rows=[];let offset=0;
 while(true){
  const response=await fetch('https://api.spotify.com/v1/playlists/'+pending.id+'/items?limit=50&offset='+offset,{headers:{Authorization:'Bearer '+access_token},signal:AbortSignal.timeout(18000)});
  if(!response.ok)throw Error('Spotify did not share this playlist’s tracks. Use a playlist you own or paste copied track links.');
  const list=await response.json();
  for(const entry of list.items||[]){
   const t=entry.item||entry.track;
   if(t?.type==='track'&&/^[a-zA-Z0-9]{22}$/.test(t.id)&&!t.is_local)rows.push({type:'track',id:t.id,title:t.name,artist:t.artists.map(a=>a.name).join(', '),artists:t.artists.map(a=>a.name),duration:(t.duration_ms||0)/1000});
  }
  if(!list.next||!list.items?.length)break;offset+=list.items.length;
 }
 if(!rows.length)throw Error('This playlist contains no importable songs.');
 return rows;
}

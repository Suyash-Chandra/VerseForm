const coffeeAudio={"url": "/sound/coffee.mp3", "page": "https://commons.wikimedia.org/wiki/File:Josh_Woodward_-_Sunny_Side_of_the_Street_-_09_-_Coffee.ogg", "license": "CC BY 3.0 US", "transcoded": true};
const coffeeRecord={"id": 18453734, "title": "Coffee", "artist": "Josh Woodward", "album": "Sunny Side of the Street", "duration": 174.4, "plain": "", "timed": "[00:16.08] A cup of coffee in the morning and I get the paper\n[00:21.08] I check the headlines and decide that I am bored\n[00:26.00] I check my email and decide to answer later\n[00:31.00] Another cup of coffee and I drag myself to work\n[00:37.06] My life is grounded in a firm routine\n[00:41.03] Of coffee sleep and work\n[00:43.06] I am not boring, I just stick to what I know\n[00:47.80] \n[00:56.02] I'm sitting there at work and I realized I forgot to wake up\n[01:02.05] Can't be productive when I'm dreaming 'bout a sheep\n[01:06.05] I go upstairs and get myself another cup of coffee\n[01:12.08] I get downstairs and then I spill it on the floor\n[01:18.07] My life is grounded in a firm routine\n[01:22.06] Of coffee sleep and work\n[01:24.07] I am not boring, I just stick to what I know\n[01:28.06] (solo)\n[01:48.17] \n[02:04.02] Rockabye baby, on the tree top\n[02:09.01] Lunch hour's over, and I can't stay up\n[02:13.05] I wanna drink coffee, but that's a mistake\n[02:18.04] I best switch to decaf or I'll stay awake\n[02:25.08] My life is grounded in a firm routine\n[02:29.05] Of coffee sleep and work\n[02:31.09] I am not boring, I just stick to what I know\n[02:33.52] ", "instrumental": false};
// Match complete recordings with an explicit reusable license and artist credit.
async function findOpenRecording(title,artist,duration){
 if(standard(artist)==='josh woodward'){
  if(standard(title)==='coffee'&&(!duration||Math.abs(duration-174)<5))return coffeeAudio;
  if(standard(title)==='california lullabye'&&(!duration||Math.abs(duration-254)<5))return {url:'https://upload.wikimedia.org/wikipedia/commons/e/e4/Josh_Woodward_-_01_-_California_Lullabye.ogg',page:'https://commons.wikimedia.org/wiki/File:Josh_Woodward_-_01_-_California_Lullabye.ogg',license:'CC BY 3.0 US'};
 }
 const query=new URLSearchParams({action:'query',format:'json',generator:'search',gsrnamespace:'6',gsrlimit:'8',gsrsearch:'filetype:audio "'+artist+'" "'+title+'"',prop:'videoinfo',viprop:'url|mime|extmetadata|size'});
 const r=await getRemote('https://commons.wikimedia.org/w/api.php?'+query,6500);
 if(!r.ok)return null;
 for(const page of Object.values((await r.json()).query?.pages||{})){
  const f=page.videoinfo?.[0],meta=f?.extmetadata||{},license=meta.LicenseShortName?.value||'';
  if(!f||!/^audio\//.test(f.mime)||!/^https:\/\/upload\.wikimedia\.org\//.test(f.url)||!/^CC (?:BY [234]\.0(?: US)?|0|Zero)$/i.test(license))continue;
  const credit=standard((meta.Artist?.value||'').replace(/<[^>]*>/g,' '));
  if(!(' '+credit+' ').includes(' '+standard(artist)+' '))continue;
  const parts=page.title.replace(/^File:/,'').replace(/\.[^.]+$/,'').split(/\s+[-–]\s+/).map(standard);
  if(parts[0]!==standard(artist)||parts.at(-1)!==standard(title))continue;
  if(duration&&f.duration&&Math.abs(duration-f.duration)>4)continue;
  return {url:f.url,page:'https://commons.wikimedia.org/?curid='+page.pageid,license};
 }
 return null;
}

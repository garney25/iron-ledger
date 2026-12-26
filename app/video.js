/* Saves a form-check video from the app to the phone's gallery. Nothing is uploaded: the file goes from this app to the phone.
   iPhone and iPad: a web page cannot write to Photos, so the share menu opens and the person taps Save Video. Safari records MP4 (H.264), which Photos takes.
   Android and computers: a normal download. On Android it lands in Downloads, and gallery apps list it there. */
const CLIP=(function(){
'use strict';
const ios=()=>/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const ext=t=>/mp4/.test(t)?'mp4':/quicktime/.test(t)?'mov':'webm';
function name(rec){return (LG.slug(rec.name)||'form-check')+'-'+LG.localDate(rec.ts)+'-'+rec.reps+'-reps.'+ext(rec.blob.type||rec.mime||'');}
function file(rec){const t=(rec.blob.type||rec.mime||'video/mp4').split(';')[0];return new File([rec.blob],name(rec),{type:t,lastModified:rec.ts});}
function down(f){const u=URL.createObjectURL(f),a=document.createElement('a');a.href=u;a.download=f.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);}
/* Called straight from the tap, with the video already in hand: iPhones refuse to open the share menu if the app first stops to load something. */
async function save(rec){
  if(!rec||!rec.blob){UI.say('That video is no longer on this phone');return 'none';}
  const f=file(rec);let can=false;try{can=!!(navigator.canShare&&navigator.canShare({files:[f]}));}catch(e){}
  if(ios()&&can){try{await navigator.share({files:[f]});UI.say(ext(f.type)==='mp4'?'Done. If you tapped Save Video, it is in Photos':'Done');return 'shared';}catch(e){if(e&&e.name==='AbortError')return 'cancelled';}}
  down(f);UI.say(ios()?'Saved to Files, in Downloads':/Android/.test(navigator.userAgent)?'Saved. Look in your gallery under Downloads':'Saved to your downloads');return 'downloaded';}
const tip=()=>ios()?'Save video opens the share menu. Tap Save Video there and it goes to Photos.':/Android/.test(navigator.userAgent)?'Save video puts a copy in your gallery, under Downloads.':'Save video puts a copy in your downloads.';
return {save,tip,name,file,ios,ext};
})();

export function classify(raw){
 let u;try{u=new URL(raw.trim())}catch{throw Error('Paste a complete HTTPS video link.')}
 if(u.protocol!=='https:'||u.username||u.password||u.port)throw Error('Use a regular HTTPS link without credentials.');
 const h=u.hostname.toLowerCase();
 const pinHosts=['pinterest.com','www.pinterest.com','in.pinterest.com','uk.pinterest.com','www.pinterest.co.uk','pinterest.co.uk'];
 if(h==='pin.it'&&/^\/[A-Za-z0-9_-]+\/?$/.test(u.pathname))return {kind:'pin',url:u.href};
 if(pinHosts.includes(h)&&/^\/pin\/\d+\/?$/.test(u.pathname))return {kind:'pin',url:'https://www.pinterest.com'+u.pathname};
 if(['youtube.com','www.youtube.com','m.youtube.com','youtu.be'].includes(h)&&(h==='youtu.be'?/^\/[A-Za-z0-9_-]{11}\/?$/.test(u.pathname):((u.pathname==='/watch'&&/^[A-Za-z0-9_-]{11}$/.test(u.searchParams.get('v')||''))||/^\/(shorts|live)\/[A-Za-z0-9_-]{11}\/?$/.test(u.pathname))))return {kind:'platform',platform:'YouTube',url:u.href};
 if(['instagram.com','www.instagram.com'].includes(h)&&/^\/(p|reel|reels|tv)\/[A-Za-z0-9_-]+\/?$/.test(u.pathname))return {kind:'platform',platform:'Instagram',url:u.href};
 if(['facebook.com','www.facebook.com','m.facebook.com','fb.watch','www.fb.watch'].includes(h)&&(h.endsWith('fb.watch')?u.pathname.length>1:/^\/(watch|reel|videos|share|[^/]+\/videos)(\/|$)/.test(u.pathname)))return {kind:'platform',platform:'Facebook',url:u.href};
 if(/\.(mp4|webm)$/i.test(u.pathname)&&!(/^(localhost|\d{1,3}(\.\d{1,3}){3}|\[)/.test(h)||h.endsWith('.local')||!h.includes('.')))return {kind:'video',url:u.href,ext:u.pathname.toLowerCase().endsWith('.webm')?'webm':'mp4'};
 throw Error('Use a Pinterest, Facebook, Instagram, YouTube or authorized direct MP4 / WebM link.');
}
export async function fetchVideo(source,signal,fetcher=fetch){
 const r=await fetcher(source.url,{signal,credentials:'omit',referrerPolicy:'no-referrer'});
 if(!r.ok)throw Error('Video server did not return a file.');
 const type=r.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
 if(!['video/mp4','video/webm','application/octet-stream'].includes(type))throw Error('The link is not a video file.');
 const max=80*1024*1024, length=Number(r.headers.get('content-length')||0);
 if(length>max)throw Error('Video exceeds the 80 MB browser limit. Open the file instead.');
 const reader=r.body?.getReader();if(!reader)throw Error('The video file was unavailable.');
 let size=0,chunks=[];try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw Error('Video exceeds the 80 MB browser limit.')}chunks.push(value)}}finally{reader.releaseLock()}
 if(!size)throw Error('The video file is empty.');
 return new Blob(chunks,{type:source.ext==='mp4'?'video/mp4':'video/webm'});
}
if(typeof document!=='undefined'){
 const $=id=>document.getElementById(id),input=$('url'),result=$('result'),status=$('status'),download=$('download'),share=$('share'),open=$('open'),video=$('video');let current,controller,blob,blobURL,sequence=0;
 function reset(){sequence++;controller?.abort();controller=null;current=null;blob=null;if(blobURL)URL.revokeObjectURL(blobURL);blobURL=null;video.removeAttribute('src');video.load();video.hidden=true;download.hidden=share.hidden=open.hidden=true;download.disabled=false;share.disabled=false;result.hidden=true;status.textContent='Pinterest · Facebook · Instagram · YouTube · MP4 / WebM';}
 input.addEventListener('input',reset);
 $('paste').addEventListener('click',async()=>{try{input.value=await navigator.clipboard.readText();reset();input.focus()}catch{input.focus();status.textContent='Touch and hold inside the field, then select Paste.'}});
 $('form').addEventListener('submit',e=>{e.preventDefault();reset();try{current=classify(input.value)}catch(err){status.textContent=err.message;return}result.hidden=false;
 open.className='primary';if(current.kind==='pin'){$('title').textContent='Pinterest video';$('message').textContent='Open the Pin to check if its creator allows a download.';open.href=current.url;open.textContent='Open in Pinterest';open.hidden=false;$('details').textContent='In Pinterest, tap Share or the three-dot menu and choose Download if offered. Video previews are not direct download files.';status.textContent='Valid Pinterest link';}
 else if(current.kind==='platform'){$('title').textContent=current.platform+' video';$('message').textContent='Open the original video and use the available official download option.';open.href=current.url;open.textContent='Open in '+current.platform;open.hidden=false;$('details').textContent='A social video page is not a direct file. Offline or creator-enabled downloads depend on the platform and account; no restricted videos are fetched.';status.textContent='Valid '+current.platform+' link';}
 else{$('title').textContent='Direct video file';$('message').textContent='Preview the video, then save it to your device.';video.src=current.url;video.hidden=false;download.hidden=false;open.href=current.url;open.textContent='Open video in browser';open.className='secondary';open.hidden=false;$('details').textContent='On Android check Downloads or Gallery. On iPhone use Files or Share → Save Video if available.';status.textContent='Direct video link recognized';}
 });
 async function getBlob(){if(blob)return blob;if(!current||current.kind!=='video')throw Error('Choose a direct video file first.');const s=sequence;controller=new AbortController();const timer=setTimeout(()=>controller?.abort(),45000);try{const b=await fetchVideo(current,controller.signal);if(s!==sequence)throw Error('Link changed');blob=b;return b}finally{clearTimeout(timer)}}
 download.addEventListener('click',async()=>{const s=sequence;download.disabled=true;status.textContent='Preparing your video…';try{const b=await getBlob();if(s!==sequence)return;blobURL ||= URL.createObjectURL(b);const a=document.createElement('a');a.href=blobURL;a.download='pd-video.'+current.ext;document.body.append(a);a.click();a.remove();status.textContent='Download requested. Check your Downloads or share the video to Gallery.';if(navigator.canShare){const f=new File([b],'pd-video.'+current.ext,{type:b.type});share.hidden=!navigator.canShare({files:[f]})}}catch(err){if(s===sequence)status.textContent='Could not save directly. Use Open video in browser if the provider permits downloads.'}finally{if(s===sequence)download.disabled=false}});
 share.addEventListener('click',async()=>{if(!blob||!current)return;try{await navigator.share({files:[new File([blob],'pd-video.'+current.ext,{type:blob.type})]})}catch{}});
}

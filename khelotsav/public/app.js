const $ = id => document.getElementById(id);
const sections = [$('details'), $('selfie-step'), $('review-step')];
let current = 0, stream, selfie = '', idPhoto = '', idGeneration = 0, reference = '', busy = false, ready = false, confirmed = '';
const message = text => { $('status').textContent = text; };
function stopCamera() { if (stream) stream.getTracks().forEach(track => track.stop()); stream = null; $('video').srcObject = null; $('video').hidden = true; $('capture').hidden = true; $('open-camera').hidden = false; }
function go(step) {
  stopCamera(); current = step;
  sections.forEach((section, index) => {section.hidden = index !== step; section.disabled = index !== step;});
  document.querySelectorAll('.steps li').forEach((item, index) => {item.removeAttribute('aria-current'); if(index === step) item.setAttribute('aria-current', 'step');});
  message(''); sections[step].querySelector('legend').setAttribute('tabindex','-1'); sections[step].querySelector('legend').focus();
}
function categoryChanged() {
  const student = $('category').value === 'Student';
  $('student-fields').hidden = !student;
  $('school').required = $('id-photo').required = student;
  for (const id of ['school','companion','id-photo']) $(id).disabled = !student;
  $('attendees').hidden = !$('category').value;
  $('attendees').textContent = `People attending: ${student && $('companion').value.trim() ? 2 : 1}`;
}
$('category').addEventListener('change', categoryChanged); $('companion').addEventListener('input', categoryChanged);
function jpeg(image, width, height, max) {
  const canvas = document.createElement('canvas'), ratio = Math.min(1, max / Math.max(width,height));
  canvas.width = Math.max(1,Math.round(width * ratio)); canvas.height = Math.max(1,Math.round(height * ratio));
  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/jpeg',.82);
}
$('id-photo').addEventListener('change', async () => {
  const generation = ++idGeneration; idPhoto = ''; $('id-preview').hidden = true;
  const file = $('id-photo').files[0]; if (!file) return;
  const url = URL.createObjectURL(file);
  try {
    if (!file.type.startsWith('image/') || file.size > 15*1024*1024) throw Error('Choose an image smaller than 15 MB.');
    $('id-help').textContent = 'Preparing photo…';
    const image = new Image(); image.src = url; await image.decode();
    if (generation !== idGeneration) return;
    idPhoto = jpeg(image,image.naturalWidth,image.naturalHeight,1500);
    $('id-preview').src = idPhoto; $('id-preview').hidden = false; $('id-help').textContent = 'Photo ready. Make sure the ID details are readable.'; message('');
  } catch (error) {if(generation === idGeneration){$('id-photo').value = ''; $('id-help').textContent = 'Choose a JPG, PNG or WebP photo, up to 15 MB.'; message(error.message || 'This photo could not be opened. Try a JPG or PNG.');}}
  finally {URL.revokeObjectURL(url);}
});
$('to-selfie').addEventListener('click', () => {
  for(const field of $('details').querySelectorAll('input,select')) if(!field.reportValidity()) return;
  if (!$('visitor').value.trim() || ($('category').value === 'Student' && $('school').value.trim().length < 2)) {message('Please enter your full name and school details.');return;}
  if($('category').value === 'Student' && !idPhoto) {message('Wait for your school ID photo to finish preparing.'); return;}
  go(1);
});
$('open-camera').addEventListener('click', async () => {
  $('open-camera').disabled = true; message('');
  try {
    if(!navigator.mediaDevices?.getUserMedia) throw Error('Camera access needs a secure browser. Open this page in Chrome or Safari.');
    const acquired = await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:800},height:{ideal:800}},audio:false});
    if(current !== 1 || document.hidden){acquired.getTracks().forEach(t=>t.stop());return;}
    stream = acquired; $('video').srcObject = stream; $('video').hidden = false; await $('video').play();
    $('camera-placeholder').hidden = $('selfie-preview').hidden = $('open-camera').hidden = true; $('capture').hidden = false;
  } catch(error) {stopCamera(); message(error.name === 'NotAllowedError' ? 'Camera permission was denied. Allow camera access in your browser settings, then try again.' : 'Camera unavailable. Close other camera apps and open this link directly in Chrome or Safari, then try again.');}
  finally {$('open-camera').disabled = false;}
});
$('capture').addEventListener('click', () => {
  const video = $('video'); if(!video.videoWidth){message('Wait a moment for the camera to become ready.');return;}
  selfie = jpeg(video,video.videoWidth,video.videoHeight,800); stopCamera();
  $('selfie-preview').src = selfie; $('selfie-preview').hidden = false; $('camera-placeholder').hidden = true;
  $('open-camera').textContent = 'Retake selfie'; $('to-review').disabled = false; message('');
});
$('to-review').addEventListener('click', () => {
  if(!selfie) return;
  $('review-selfie').src = selfie; $('review-name').textContent = $('visitor').value.trim(); $('review-category').textContent = $('category').selectedOptions[0].textContent;
  const values = [['Mobile', $('phone').value.trim()], ['Email', $('email').value.trim() || 'Not provided'], ['Query', $('query').value.trim() || 'None'], ['People attending', $('category').value === 'Student' && $('companion').value.trim() ? '2' : '1']];
  if($('category').value === 'Student') values.push(['School', $('school').value.trim()],['School ID','Photo attached'],['Companion',$('companion').value.trim() || 'None']);
  $('review-details').replaceChildren(); for(const [name,value] of values){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=name;dd.textContent=value;$('review-details').append(dt,dd);}
  go(2);
});
document.querySelectorAll('[data-back]').forEach(button=>button.addEventListener('click',()=>{if(!busy)go(Number(button.dataset.back));}));
$('form').addEventListener('submit', async event => {
  event.preventDefault(); if(current !== 2 || busy) return;
  if(!ready){message('Registration is temporarily unavailable. Please try again shortly or call the school.');return;}
  if(!$('consent').checked || !selfie) return;
  busy = true; $('review-step').disabled = true; $('submit').textContent = 'Saving registration…'; message('Please keep this page open while we confirm your registration.');
  reference ||= crypto.randomUUID();
  const student = $('category').value === 'Student';
  try {
    const response = await fetch('/api/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ref:reference,category:$('category').value,visitor:$('visitor').value.trim(),phone:$('phone').value.trim(),email:$('email').value.trim(),message:$('query').value.trim(),consent:$('consent').checked,company:$('company').value,school:student ? $('school').value.trim() : '',companion:student ? $('companion').value.trim() : '',selfie,...(student ? {id:idPhoto} : {})}),signal:AbortSignal.timeout(65000)});
    const result = await response.json();
    if(!response.ok || result.ok !== true || !result.reference) throw Error(result.message || 'Registration was not confirmed. Please retry.');
    confirmed = result.reference; $('reference').textContent = confirmed; $('form').hidden = true; document.querySelector('.steps').hidden = true; $('receipt').hidden = false; $('receipt').focus(); stopCamera();
  } catch(error){message(error.name === 'TimeoutError' ? 'Confirmation took too long. Please retry here; your reference stays the same.' : error.message || 'Connection interrupted. Please retry.');}
  finally {busy = false; $('review-step').disabled = false; $('submit').textContent = 'Complete registration';}
});
$('save-receipt').addEventListener('click',()=>{
  if(!confirmed)return;
  const blob=new Blob([`KHELOTSAV — Sanskar Public School\nRegistration received\n\nName: ${$('visitor').value.trim()}\nCategory: ${$('category').selectedOptions[0].textContent}\nReference: ${confirmed}\n\nFollow the school's event and entry instructions.\nhttps://khelotsav.sanskarschools.com\n`],{type:'text/plain;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Khelotsav-confirmation.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
window.addEventListener('pagehide',stopCamera); document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCamera();});
categoryChanged(); sections.slice(1).forEach(section=>section.disabled=true);
fetch('/api/status').then(r=>r.json()).then(data=>{ready=data.ready === true; $('setup').hidden=ready;}).catch(()=>{$('setup').hidden=false;});

const $ = id => document.getElementById(id);
let activeCamera, reference = '', busy = false, ready = false, confirmed = '';
const message = text => { $('status').textContent = text; };
const idMessage = text => { $('id-status').textContent = text; };

function jpeg(image, width, height, max) {
  const canvas = document.createElement('canvas'), ratio = Math.min(1, max / Math.max(width,height));
  canvas.width = Math.max(1,Math.round(width * ratio)); canvas.height = Math.max(1,Math.round(height * ratio));
  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/jpeg',.82);
}

function stopCamera() {
  if (!activeCamera) return;
  const { camera, stream } = activeCamera;
  activeCamera = null;
  stream?.getTracks().forEach(track => track.stop());
  camera.video.srcObject = null;
  camera.video.hidden = camera.capture.hidden = camera.cancel.hidden = true;
  camera.open.hidden = false;
  camera.open.disabled = false;
  camera.preview.hidden = !camera.photo;
  if (camera.placeholder) camera.placeholder.hidden = Boolean(camera.photo);
}

function setupCamera({video, preview, open, capture, cancel, placeholder, facingMode, max, showMessage, onCapture}) {
  const camera = {video:$(video), preview:$(preview), open:$(open), capture:$(capture),
    cancel:$(cancel), placeholder:placeholder && $(placeholder), photo:''};

  camera.open.addEventListener('click', async () => {
    stopCamera();
    const session = {camera};
    activeCamera = session;
    camera.open.disabled = true;
    camera.cancel.hidden = false;
    showMessage('');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Error('Camera unavailable');
      const stream = await navigator.mediaDevices.getUserMedia({
        video:{facingMode:{ideal:facingMode},width:{ideal:max},height:{ideal:max}}, audio:false
      });
      if (session !== activeCamera || document.hidden) {
        stream.getTracks().forEach(track => track.stop());
        if (session === activeCamera) stopCamera();
        return;
      }
      session.stream = stream;
      camera.video.srcObject = stream;
      camera.video.hidden = false;
      camera.preview.hidden = true;
      if (camera.placeholder) camera.placeholder.hidden = true;
      await camera.video.play();
      if (session !== activeCamera) return;
      camera.open.hidden = true;
      camera.open.disabled = false;
      camera.capture.hidden = false;
      if (document.activeElement === camera.open || document.activeElement === document.body) camera.capture.focus();
    } catch (error) {
      if (session !== activeCamera) return;
      stopCamera();
      showMessage(error.name === 'NotAllowedError'
        ? 'Camera permission was denied. Allow camera access in your browser settings, then try again.'
        : 'Camera unavailable. Close other camera apps and open this link directly in Chrome or Safari, then try again.');
    }
  });

  camera.cancel.addEventListener('click', () => {
    stopCamera();
    showMessage('');
    camera.open.focus();
  });

  camera.capture.addEventListener('click', () => {
    if (!camera.video.videoWidth || !camera.video.videoHeight) {
      showMessage('Wait a moment for the camera to become ready.');
      return;
    }
    try {
      camera.photo = jpeg(camera.video, camera.video.videoWidth, camera.video.videoHeight, max);
    } catch {
      showMessage('The photo could not be taken. Try again.');
      return;
    }
    camera.preview.src = camera.photo;
    stopCamera();
    onCapture(camera);
    camera.open.focus();
  });

  return camera;
}

const idCamera = setupCamera({
  video:'id-video', preview:'id-preview', open:'open-id-camera', capture:'capture-id',
  cancel:'cancel-id-camera', facingMode:'environment', max:1500, showMessage:idMessage,
  onCapture(camera) {
    camera.open.textContent = 'Retake ID photo';
    idMessage('Photo ready. Make sure the ID details are readable.');
    $('aadhaar-masked').checked = false;
    updateMaskConfirmation();
    message('');
  }
});
const selfieCamera = setupCamera({
  video:'video', preview:'selfie-preview', open:'open-camera', capture:'capture',
  cancel:'cancel-camera', placeholder:'camera-placeholder', facingMode:'user', max:800,
  showMessage:message,
  onCapture(camera) {
    camera.open.textContent = 'Retake selfie';
    $('selfie-state').textContent = 'PHOTO READY';
    $('selfie-state').classList.add('ready');
    message('');
  }
});

function updateMaskConfirmation() {
  const needsConfirmation = $('id-type').value === 'masked-aadhaar' && Boolean(idCamera.photo);
  $('aadhaar-mask-confirmation').hidden = !needsConfirmation;
  $('aadhaar-masked').disabled = !needsConfirmation;
  $('aadhaar-masked').required = needsConfirmation;
}

function idTypeChanged() {
  if (activeCamera?.camera === idCamera) stopCamera();
  idCamera.photo = '';
  idCamera.preview.hidden = true;
  idCamera.preview.removeAttribute('src');
  idCamera.open.textContent = 'Open ID camera';
  $('aadhaar-masked').checked = false;
  updateMaskConfirmation();
  idMessage('');

  const student = $('category').value === 'Student';
  const type = $('id-type').value;
  $('id-camera-controls').hidden = !student && !type;
  $('id-help').textContent = type === 'masked-aadhaar'
    ? 'Use the front of your Masked Aadhaar card and cover the QR code if it is visible. Only the last four digits should be visible.'
    : student
      ? 'Place your school ID in the frame and make sure the details are readable.'
      : 'Place your chosen photo ID in the frame and make sure the details are readable.';
}

function updateAttendees() {
  const category = $('category').value;
  $('attendees').hidden = !category;
  const count = category === 'Student' && $('companion').value.trim() ? 2 : 1;
  $('attendee-text').textContent = `${count} ${count === 1 ? 'person' : 'people'} attending`;
}

function categoryChanged() {
  const category = $('category').value;
  const student = category === 'Student';
  const visitor = Boolean(category) && !student;
  $('student-fields').hidden = !student;
  $('school').required = student;
  for (const id of ['school','companion']) $(id).disabled = !student;
  $('id-section').hidden = !category;
  $('id-title').textContent = student ? 'School ID photo *' : 'Photo ID *';
  $('visitor-id-type').hidden = !visitor;
  $('id-type').disabled = !visitor;
  $('id-type').required = visitor;
  $('id-type').value = '';
  idTypeChanged();
  updateAttendees();
}
$('category').addEventListener('change', categoryChanged);
$('id-type').addEventListener('change', idTypeChanged);
$('companion').addEventListener('input', updateAttendees);

$('form').addEventListener('submit', async event => {
  event.preventDefault(); if(busy) return;
  if(!ready){message('Registration is temporarily unavailable. Please try again shortly or call the school.');return;}
  if($('visitor').value.trim().length < 2 || ($('category').value === 'Student' && $('school').value.trim().length < 2)){message('Please enter your full name and school details.');return;}
  if(activeCamera){
    const {camera} = activeCamera;
    message(camera.capture.hidden ? 'Wait for the camera to open or cancel it.' : 'Take the photo or cancel the camera before registering.');
    (camera.capture.hidden ? camera.cancel : camera.capture).focus();
    return;
  }
  const student = $('category').value === 'Student';
  if(!idCamera.photo){idMessage(student ? 'Take a photo of your school ID before registering.' : 'Take a photo of your chosen ID before registering.');idCamera.open.focus();return;}
  if(!selfieCamera.photo){message('Please take your live selfie before registering.');selfieCamera.open.focus();return;}
  if(!$('consent').checked) return;
  reference ||= crypto.randomUUID();
  const payload={ref:reference,category:$('category').value,visitor:$('visitor').value.trim(),phone:$('phone').value.trim(),email:$('email').value.trim(),message:$('query').value.trim(),consent:true,company:$('company').value,school:student ? $('school').value.trim() : '',companion:student ? $('companion').value.trim() : '',selfie:selfieCamera.photo,id:idCamera.photo,...(student ? {} : {idType:$('id-type').value,aadhaarMasked:$('aadhaar-masked').checked})};
  busy = true; document.querySelectorAll('#form fieldset').forEach(fieldset=>fieldset.disabled=true);
  $('submit').querySelector('span').textContent = 'Saving registration...'; message('Please keep this page open while we confirm your registration.');
  try {
    const response = await fetch('/api/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(65000)});
    const result = await response.json();
    if(!response.ok || result.ok !== true || !result.reference) throw Error(result.message || 'Registration was not confirmed. Please retry.');
    confirmed = result.reference; $('reference').textContent = confirmed; $('form').hidden = true;
    $('receipt').hidden = false; $('receipt').focus(); stopCamera();
  } catch(error) {message(error.name === 'TimeoutError' ? 'Confirmation took too long. Please retry here with the same details; your reference stays the same.' : error.message || 'Connection interrupted. Please retry.');}
  finally {busy = false; document.querySelectorAll('#form fieldset').forEach(fieldset=>fieldset.disabled=false); $('submit').querySelector('span').textContent = 'Register for Khelotsav';}
});
$('save-receipt').addEventListener('click',()=>{
  if(!confirmed)return;
  const blob=new Blob([`KHELOTSAV - Sanskar Public School\nRegistration received\n\nName: ${$('visitor').value.trim()}\nCategory: ${$('category').selectedOptions[0].textContent}\nReference: ${confirmed}\n\nFollow the school's event and entry instructions.\nhttps://khelotsav.sanskarschools.com\n`],{type:'text/plain;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Khelotsav-confirmation.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
window.addEventListener('pagehide',stopCamera); document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCamera();});
categoryChanged();
fetch('/api/status').then(r=>r.json()).then(data=>{ready=data.ready === true; $('setup').hidden=ready;}).catch(()=>{$('setup').hidden=false;});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Miniflare} from 'miniflare';
import sharp from 'sharp';
import {unzipSync,strFromU8} from 'fflate';
import {spreadsheet} from '../worker/xlsx.ts';

test('event registration saves privately and retries cannot duplicate or overwrite',async t=>{
  const mf=new Miniflare({modules:true,scriptPath:'khelotsav/worker.mjs',compatibilityDate:'2026-05-22',d1Databases:['DB'],r2Buckets:['FILES'],outboundService:()=>{throw Error('External calls forbidden in test')}});
  t.after(()=>mf.dispose());const db=await mf.getD1Database('DB');
  for(const sql of readFileSync('drizzle/0003_khelotsav.sql','utf8').split(';').map(x=>x.trim()).filter(Boolean))await db.prepare(sql).run();
  const jpeg=await sharp({create:{width:8,height:8,channels:3,background:'#aabbcc'}}).jpeg().toBuffer();
  const image='data:image/jpeg;base64,'+jpeg.toString('base64');
  const data={ref:crypto.randomUUID(),category:'Student',visitor:'Test Visitor',phone:'9876543210',email:'',school:'Test School',companion:'Test Companion',message:'Question',consent:true,selfie:image,id:image};
  const send=(p,origin='https://event.test')=>mf.dispatchFetch('https://event.test/api/register',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(p)});
  assert.equal((await send(data,'https://unrelated.test')).status,403);
  for(const patch of [{id:''},{selfie:''},{phone:'123'},{consent:false},{visitor:' '},{category:'unknown'}])assert.equal((await send({...data,...patch})).status,422);
  const result=await send(data);assert.equal(result.status,200,await result.clone().text());const receipt=await result.json();assert.equal(receipt.ok,true);
  const repeated=await send(data);assert.equal(repeated.status,200);assert.deepEqual(await repeated.json(),receipt);
  assert.equal((await send({...data,visitor:'Changed Visitor'})).status,409);
  const row=await db.prepare('SELECT * FROM khelotsav_registrations').first();assert.equal(row.visitor,'Test Visitor');assert.equal(row.attendees,2);assert.equal(row.phone,'9876543210');
  const bucket=await mf.getR2Bucket('FILES');assert.ok(await bucket.get(row.selfie_key));assert.ok(await bucket.get(row.id_key));assert.equal((await bucket.list()).objects.length,2);
  assert.equal((await db.prepare('SELECT COUNT(*) AS count FROM khelotsav_registrations').first()).count,1);
  assert.equal((await mf.dispatchFetch('https://event.test/api/photos/'+row.id)).status,404);
  assert.equal((await mf.dispatchFetch('https://event.test/api/status')).status,200);

  const visitor = {...data,category:'Guardian',school:'',companion:''};
  const {id: _photo, ...legacy} = {...visitor,ref:crypto.randomUUID()};
  assert.equal((await send(legacy)).status,422);
  const legacyData = {category:legacy.category,visitor:legacy.visitor,phone:legacy.phone,email:legacy.email,message:legacy.message,school:'',companion:'',selfie:legacy.selfie,id:''};
  const legacyHash = Buffer.from(await crypto.subtle.digest('SHA-256',Buffer.from(JSON.stringify(legacyData)))).toString('hex');
  await db.prepare('INSERT INTO khelotsav_registrations (id,reference,category,visitor,phone,selfie_key,payload_hash,consent_at,created_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(legacy.ref,'KHEL-'+legacy.ref.toUpperCase(),legacy.category,legacy.visitor,legacy.phone,'legacy/selfie.jpg',legacyHash,Date.now(),Date.now()).run();
  assert.equal((await send(legacy)).status,200);

  for(const [category,idType] of [['Guardian','voter-id'],['Other','other-id'],['Other','masked-aadhaar']]){
    const registration = {...visitor,ref:crypto.randomUUID(),category,idType};
    assert.equal((await send({...registration,id:''})).status,422);
    assert.equal((await send({...registration,idType:'unknown'})).status,422);
    if(idType==='masked-aadhaar')assert.equal((await send(registration)).status,422);
    const submission = {...registration,aadhaarMasked:idType==='masked-aadhaar'};
    const saved = await send(submission);
    assert.equal(saved.status,200,await saved.clone().text());
    assert.deepEqual(await (await send(submission)).json(),await saved.json());
    const stored = await db.prepare('SELECT id_key,attendees FROM khelotsav_registrations WHERE id = ?').bind(registration.ref).first();
    assert.ok(stored.id_key.endsWith('/'+idType+'.jpg'));
    assert.equal(stored.attendees,1);
    assert.ok(await bucket.get(stored.id_key));
  }
});

test('Excel download is an XLSX package with safe literal cells and readable Unicode',()=>{
  const data=spreadsheet(['Name','Mobile'],[['=HYPERLINK("bad")','0987654321'],['खेलोत्सव & <school>','9876543210']]);
  const files=unzipSync(data);assert.ok(files['[Content_Types].xml']);assert.ok(files['xl/workbook.xml']);
  const sheet=strFromU8(files['xl/worksheets/sheet1.xml']);assert.ok(sheet.includes('खेलोत्सव &amp; &lt;school&gt;'));assert.ok(sheet.includes('0987654321'));assert.ok(sheet.includes('t="inlineStr"'));assert.ok(!sheet.includes('<f>'));
});

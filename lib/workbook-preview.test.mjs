import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import ts from 'typescript';

function load(file, modules) {
  const api={};
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{
    exports:api,Response,Request,URL,Uint8Array,Buffer,
    require:name=>modules[name]??{},
  });
  return api;
}

test('Original workbook preview preserves bytes, reuses private Drive files and never changes sharing',async()=>{
  let stored=null,uploads=0,trashed=0,conflict=false;
  const bytes=Buffer.from('PK\x03\x04unchanged-workbook');
  const original=Buffer.from(bytes);
  const api=load('./workbook-preview.ts',{
    'node:crypto':{createHash},
    './volunteer-store':{
      readIntakeJson:async()=>stored,
      saveIntakeFile:async(path,json)=>{assert.match(path,/^workbook-previews\/[a-f0-9]{64}\.json$/);if(conflict){stored={driveFileId:'concurrent-file'};throw Error('Record exists');}stored=JSON.parse(json);},
    },
    './receipt-drive':{
      uploadDriveReceipt:async(name,uploaded)=>{assert.equal(name,'budget.xlsx');assert.deepEqual(uploaded,original);uploads++;return 'private-copy';},
      trashDriveReceipt:async id=>{assert.equal(id,'private-copy');trashed++;},
    },
  });
  const direct=await api.workbookPreviewResponse('budget.xlsx',null,'original-private-file');
  assert.equal((await direct.json()).viewerUrl,'https://drive.google.com/file/d/original-private-file/preview');
  assert.equal(uploads,0);assert.equal(direct.headers.get('cache-control'),'private, no-store');
  for(let i=0;i<2;i++)assert.equal((await(await api.workbookPreviewResponse('budget.xlsx',bytes)).json()).viewerUrl,'https://drive.google.com/file/d/private-copy/preview');
  assert.equal(uploads,1);assert.deepEqual(bytes,original);
  stored=null;conflict=true;
  assert.equal((await(await api.workbookPreviewResponse('budget.xlsx',bytes)).json()).viewerUrl,'https://drive.google.com/file/d/concurrent-file/preview');
  assert.equal(trashed,1);
  assert.equal((await api.workbookPreviewResponse('receipt.pdf',bytes)).status,415);
  assert.equal((await api.workbookPreviewResponse('budget.xlsx',Buffer.from('not an xlsx'))).status,415);
  assert.equal((await api.workbookPreviewResponse('budget.xlsx',null)).status,404);
  await assert.rejects(api.workbookPreviewResponse('budget.xlsx',null,'bad/id'),/Invalid workbook/);
});

test('Report workbook preview enforces admin authorization and uses the selected original version',async()=>{
  let role=null,calls=0;
  const api=load('../app/api/funding-reports/[id]/[file]/route.ts',{
    '@/lib/session':{getTeamAccess:async()=>role?{role}:null},
    '@/lib/funding-reports':{fundingReport:async(id,version)=>{assert.equal(id,'report');assert.equal(version,2);return{attachments:[{name:'budget.xlsx',path:'original',driveFileId:'private-file'}]};}},
    '@/lib/workbook-preview':{workbookPreviewResponse:async(name,bytes,id)=>{calls++;assert.equal(name,'budget.xlsx');assert.equal(bytes,null);assert.equal(id,'private-file');return Response.json({viewerUrl:'private'});}},
  });
  const request=new Request('https://portal.example/api/funding-reports/report/0?version=2&preview=workbook'),params={params:Promise.resolve({id:'report',file:'0'})};
  for(role of [null,'volunteer'])assert.equal((await api.GET(request,params)).status,404);
  assert.equal(calls,0);role='admin';assert.equal((await api.GET(request,params)).status,200);assert.equal(calls,1);
});

test('Funding request workbook preview enforces admin access before reading private attachments',async()=>{
  const id='11111111-1111-1111-1111-111111111111';let role=null,reads=0,calls=0;
  const bytes=Buffer.from('PKoriginal');
  const api=load('../app/api/funding-requests/[id]/[file]/route.ts',{
    '@/lib/session':{getTeamAccess:async()=>role?{role}:null},
    '@/lib/volunteer-store':{submissionIdPattern:/^[a-f0-9-]{36}$/,readIntakeJson:async()=>({kind:'funding',attachments:['budget.xlsx']}),readIntakeFile:async path=>{reads++;assert.equal(path,`files/${id}/0`);return bytes;}},
    '@/lib/workbook-preview':{workbookPreviewResponse:async(name,input)=>{calls++;assert.equal(name,'budget.xlsx');assert.deepEqual(input,bytes);return Response.json({viewerUrl:'private'});}},
  });
  const request=new Request(`https://portal.example/api/funding-requests/${id}/0?preview=workbook`),params={params:Promise.resolve({id,file:'0'})};
  for(role of [null,'volunteer'])assert.equal((await api.GET(request,params)).status,404);
  assert.equal(reads,0);role='admin';assert.equal((await api.GET(request,params)).status,200);assert.equal(reads,1);assert.equal(calls,1);
});

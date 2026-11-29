import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

function load(file, modules) {
  const api={};
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{
    exports:api,Response,Blob,Uint8Array,TextEncoder,TextDecoder,URL,Buffer,
    process:{env:{NODE_ENV:'development'},cwd:()=>'/private/tmp'},
    require:name=>modules[name]??{},
  });
  return api;
}

test('PDF previews remain private, enforce admin access and resolve the requested report version',async()=>{
  const store=load('./volunteer-store.ts',{'node:path':{resolve:(...p)=>p.join('/')}});
  let role=null, reads=0, drive=false;
  const api=load('../app/api/funding-reports/[id]/[file]/route.ts',{
    '@/lib/session':{getTeamAccess:async()=>role?{role}:null},
    '@/lib/funding-reports':{fundingReport:async(id,version)=>{assert.equal(id,'report');assert.equal(version,2);return{attachments:[{name:'receipt.pdf',path:'private/receipt',...(drive?{driveFileId:'drive-file'}:{})}]};}},
    '@/lib/volunteer-store':{privateAttachmentResponse:store.privateAttachmentResponse,readIntakeFile:async path=>{assert.equal(path,'private/receipt');reads++;return new TextEncoder().encode('%PDF-1.7\nprivate content');}},
    '@/lib/receipt-drive':{readDriveReceipt:async id=>{assert.equal(id,'drive-file');reads++;return new TextEncoder().encode('%PDF-1.7\nprivate Drive content');}},
  });
  const request=new Request('https://portal.example/api/funding-reports/report/0?version=2&preview=1');
  const params={params:Promise.resolve({id:'report',file:'0'})};
  assert.equal((await api.GET(request,params)).status,404);assert.equal(reads,0);
  role='volunteer';assert.equal((await api.GET(request,params)).status,404);assert.equal(reads,0);
  role='admin';
  for(drive of [false,true]){
    const response=await api.GET(request,params);
    assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'application/pdf');assert.equal(response.headers.get('cache-control'),'private, no-store');assert.match(response.headers.get('content-disposition'),/^inline/);
  }
  assert.equal(reads,2);
  assert.equal((await api.GET(new Request('https://portal.example/?version=bad&preview=1'),params)).status,404);
  assert.equal(reads,2);
  assert.equal(store.privateAttachmentResponse(new TextEncoder().encode('not a PDF'),'receipt.pdf',true).status,415);
});

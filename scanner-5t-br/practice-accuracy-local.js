((root)=>{
'use strict';
const printed=Object.freeze({Q1:'027',Q2:'104',Q3:'999',Q4:null});
const fixtureLabel=number=>Object.keys(printed).find(key=>printed[key]!==null&&printed[key]===number)??'other/redacted';
const read=/^(?:[A-E]|Skipped|Double|Unclear)$/;
const keyPattern=/^(?:[A-E]|Faint:[A-E]|Skipped|Double|Unclear)$/;
const causePattern=/^(?:single|skipped|double|row-untrusted|overfill|touching|overfill-and-touching|in-between-darkness)$/;
const numeric=(x,scale)=>Number.isFinite(x)?Math.round(x*scale)/scale:null;
const ratio=x=>Number.isFinite(x)&&x>=0&&x<=1?numeric(x,10000):null;
const statusPattern=/^(?:matched|repeat-scan|unreadable|unknown-number|disagreement|duplicate-roster|review)$/;
const idReason=/^(?:double|blank|unclear-grid|unclear-mark|unclear-overfill)$/;
function idPositions(frame){
 return [1,2,3].map(position=>{
  const reasons=Array.isArray(frame?.reasons)?frame.reasons:[];
  const exact=reasons.find(r=>r?.position===position);
  if(frame?.kind==='number')return {position,result:'read',reason:null};
  if(frame?.kind==='review'&&exact)return {position,result:'review',reason:idReason.test(exact.kind)?exact.kind:null};
  if(frame?.kind==='review'&&reasons.length&&reasons.every(r=>Number.isInteger(r?.position)&&r.position>=1&&r.position<=3&&idReason.test(r.kind)))return {position,result:'read',reason:null};
  return {position,result:'not-read',reason:frame?.kind==='not-id-sheet'?'not-id-sheet':null};
 });
}
function keyFor(keys,index,name){
 if(!/^[QH][1-4]$/.test(name))return null;
 const key=keys[index]?.[name];
 return Array.isArray(key)&&key.length===60&&key.every(v=>keyPattern.test(v))?key:null;
}
function summarize({key,form,records,final,initial=final,student,ids,checkedId,cause}){
 if(!Array.isArray(key)||key.length!==60||!key.every(v=>keyPattern.test(v))||!Array.isArray(records)||records.length<1||!Array.isArray(final))return null;
 const selected=records.slice(0,6),anchor=selected[0].q,w=selected[0].width,h=selected[0].height;
 const pose=selected.map(f=>{
  if(!anchor||!f.q||!(w>0&&h>0)||anchor.length!==4||f.q.length!==4)return {corners:null,movementFraction:null};
  return {corners:f.q.map(p=>[ratio(p.x/w),ratio(p.y/h)]),movementFraction:numeric(Math.max(...f.q.map((p,i)=>Math.hypot(p.x-anchor[i].x,p.y-anchor[i].y)))/Math.min(w,h),10000)};
 });
 const items=[];
 for(let i=0;i<60;i++){
  const wanted=key[i]??null,value=final[i],before=initial?.[i];
  if(!read.test(value))continue;
  const frames=selected.map((f,j)=>{
   const reading=f.readings?.[i],r=f.itemScores?.[i];
   return {reading:read.test(reading)?reading:null,cause:causePattern.test(r?.[0])?r[0]:null,darkest:ratio(r?.[1]),secondDarkest:ratio(r?.[2]),corners:pose[j].corners,movementFraction:pose[j].movementFraction};
  });
  const reasons=[];
  if(new Set(frames.map(f=>f.reading).filter(r=>r!==null)).size>1)reasons.push('frame-disagreement');
  if(before==='Skipped')reasons.push(value==='Skipped'?'blank-confirmed':'apparent-blank-reviewed');
  if(value==='Unclear')reasons.push('unclear-review');
  if(value==='Double')reasons.push('double-mark-review');
  if(wanted!==null&&value!==wanted.replace('Faint:','')&&value!=='Unclear')reasons.push('practice-key-mismatch');
  if(reasons.length)items.push({item:i+1,read:read.test(before)?before:null,expected:wanted,final:value,reason:reasons.join('; '),reasons,frames});
 }
 const codes=checkedId?selected.map(f=>({number:'full-id',review:'review','not-id-sheet':'not-id-sheet'})[f.studentRead?.kind]??null):[];
 let matchesPrinted=null,readFixture=null,assignedFixture=null;
 if(checkedId){
  const full=(ids??[]).filter(f=>f?.kind==='number');
  if(full.length>=2&&full.every(f=>f.number===full[0].number)){readFixture=fixtureLabel(full[0].number);if(Object.hasOwn(printed,form))matchesPrinted=printed[form]!==null&&full[0].number===printed[form];}
  if(student?.kind==='matched')assignedFixture=fixtureLabel(student.number);
 }
 const code=student?.code??student?.kind??null;
 return {label:'practice-only',closeCause:/^(?:sample-cap|settled|deadline)$/.test(cause)?cause:null,items,studentNo:{matchesPrinted,readFixture,assignedFixture,code:statusPattern.test(code)?code:null,frameCodes:codes, framePositions:checkedId?selected.map((f,i)=>idPositions((ids??[])[i]??f.studentRead)):[]}};
}
const api=Object.freeze({keyFor,summarize});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PilotPracticeAccuracy=api;
})(typeof window==='undefined'?globalThis:window);

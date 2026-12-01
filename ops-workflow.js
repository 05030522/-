(() => {
  'use strict';
  const M=ShopOps;
  const waiting=j=>!!j&&['대기','수집 중'].includes(j.status);
  const text=(s,max=1800)=>typeof s==='string'&&s.trim()&&s.length<=max;
  const when=v=>new Date(v).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false});
  function begin(existing){
    if(waiting(existing))return existing;
    return {id:crypto.randomUUID(),at:new Date().toISOString(),status:'대기'};
  }
  function finish(job,pack){
    const r=pack.refresh;if(!r)return job;
    if(!waiting(job)||r.requestId!==job.id)throw Error('현재 대기 중인 요청 ID와 다른 결과입니다.');
    const ts=Date.parse(r.checkedAt);
    if(!pack.rows.length||!Number.isFinite(ts)||ts<Date.parse(job.at)||ts>Date.now()+300000||!['complete','partial'].includes(r.outcome)||!text(r.message,800))throw Error('원본 행·확인 시각·수집 결과 설명을 확인하세요.');
    return {...job,checkedAt:r.checkedAt,status:r.outcome==='complete'?'반영 완료':'부분 반영',message:r.message};
  }
  function prompt(t,brand,name,run,context){
    const template={format:'shop-task-result/1',runId:run,status:'done',summary:'확인한 결과',source:'실제 보고서명 또는 화면 경로',start:t.start,end:t.end,measures:[{label:'확인 지표',value:0,unit:'건'}],hypothesis:'해석 및 다른 가능한 설명',next:'다음에 실제로 수행할 구체적인 행동',verify:'어느 기간에 어떤 지표로 검증할지',missing:[]};
    return ['틱톡샵 운영 담당자로서 다음 한 건을 조사해 주세요.','브랜드 '+brand+' / 제품 '+name+' / 제품 ID '+t.product,'업무 '+t.title,'분석 기간 '+M.when(t.start,t.end),'시작 근거 '+t.evidence,'원본 '+(t.source||'기록 확인 필요'),'할 일 '+t.next,'판정 지표 '+t.verify,'대시보드 참고값 (각각의 기간과 출처를 유지) '+context,'같은 브랜드·제품·기간의 Seller Center 또는 Affiliate Center 자료를 확인하세요. 수치 비교는 동일 정의와 기간 길이로 합니다. 확인한 사실과 가능한 원인을 분리하고 후속 업무 하나와 검증 시점을 제안하세요. 샵 변경·메시지 발송은 별도 요청이 있을 때만 합니다.','응답의 마지막에 아래 형식의 JSON 하나를 반환하세요. runId를 그대로 유지하고 예시 문구·수치는 전부 실제 값으로 교체하세요. 근거가 없으면 measures를 빈 배열로 두고 status를 blocked, missing을 필요한 자료 목록으로 설정하세요. status는 done, partial, blocked 중 하나입니다. 새 수치는 대시보드 공식 KPI와 별도로 업무 결과에 기록됩니다.',JSON.stringify(template,null,2)].join('\n\n');
  }
  function parse(s,run){
    const raw=s.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
    let r;try{r=JSON.parse(raw);}catch{throw Error('GPT 답변의 JSON 부분 전체를 붙여넣어 주세요.');}
    if(r?.format!=='shop-task-result/1'||r.runId!==run)throw Error('이 업무에서 발급한 실행 ID와 결과가 일치하지 않습니다.');
    if(!['done','partial','blocked'].includes(r.status)||![r.summary,r.source,r.next,r.verify].every(v=>text(v))||!BG.dateValid(r.start)||!BG.dateValid(r.end)||r.start>r.end)throw Error('결과 상태·출처·기간·후속 조치·확인 지표를 확인하세요.');
    if(!Array.isArray(r.measures)||r.measures.length>30||r.measures.some(m=>!m||!text(m.label,150)||!text(m.unit,30)||typeof m.value!=='number'||!Number.isFinite(m.value)))throw Error('측정값의 지표명·숫자·단위를 확인하세요.');
    if(!Array.isArray(r.missing)||r.missing.length>20||r.missing.some(x=>!text(x,350))||(r.status!=='done'&&!r.missing.length))throw Error('미확인 항목은 missing 목록에 적어 주세요.');
    if(r.hypothesis!=null&&typeof r.hypothesis!=='string')throw Error('분석 설명을 확인하세요.');
    return {format:r.format,runId:run,status:r.status,start:r.start,end:r.end,summary:r.summary,source:r.source,measures:r.measures.map(m=>({label:m.label,value:m.value,unit:m.unit})),hypothesis:(r.hypothesis||'').slice(0,1800),next:r.next,verify:r.verify,missing:r.missing};
  }
  function outcome(r){return r.status==='blocked'?'자료 확보 후 재확인':r.status==='partial'?'누락 자료 보완':'다음 조치 실행';}
  function follow(t,r,run){
    return {product:t.product,key:'follow-'+run,start:r.start,end:r.end,title:outcome(r)+' · '+r.next.slice(0,90),evidence:r.summary,next:r.next,verify:r.verify,source:r.source,route:t.route};
  }
  globalThis.OpsWorkflow={waiting,when,begin,finish,prompt,parse,follow,outcome};
})();
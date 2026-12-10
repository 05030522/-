
/* Read-only campaign planning. Operational inputs remain in this browser. */
const OpsOutreach=(()=>{
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num=(x,def=0)=>x!==''&&x!=null&&Number.isFinite(+x)&&+x>=0?+x:def;
  const fmt=x=>x==null?'—':Math.round(x).toLocaleString('ko-KR');
  const pct=(a,b)=>b>0?(100*a/b).toFixed(2)+'%':'—';
  const tiers=['T3 이상','T3 미만'];
  const key=id=>'brand-growth:outreach-plan:1:'+id;
  function shift(s,n){if(!/^\d{4}-\d{2}-\d{2}$/.test(s||''))return '';const d=new Date(s+'T00:00:00Z');if(!Number.isFinite(+d))return '';d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
  function allocate(total,weights){
    const sum=weights.reduce((a,b)=>a+b,0);if(sum<=0)return weights.map(()=>0);
    const parts=weights.map(x=>x*total/sum),out=parts.map(Math.floor);
    const rank=parts.map((x,i)=>[i,x-out[i]]).sort((a,b)=>b[1]-a[1]||a[0]-b[0]);
    for(let left=total-out.reduce((a,b)=>a+b,0),i=0;i<left;i++)out[rank[i][0]]++;
    return out;
  }
  function observed(text){
    if(!String(text||'').trim())return null;
    const values=String(text).trim().split(/\r?\n/).map(l=>l.trim().split(/\s*,\s*/));
    if(values.length>1000||values.some(a=>a.length!==3||a.some(x=>shift(x,0)!==x)))throw Error('실측 날짜는 한 줄에 초대일,발송일,첫 영상 게시일을 YYYY-MM-DD로 넣으세요.');
    const ms=86400000, d=(a,b)=>(Date.parse(b)-Date.parse(a))/ms, pre=values.map(([a,b])=>d(a,b)), post=values.map(([,a,b])=>d(a,b));
    if([...pre,...post].some(x=>x<0))throw Error('초대→샘플 발송→첫 영상 게시 날짜 순서를 확인하세요.');
    const avg=a=>a.reduce((n,x)=>n+x,0)/a.length;
    return {n:values.length,pre:avg(pre),post:avg(post)};
  }
  function plan(p){
    const total=Math.floor(num(p.total)),top=Math.floor(num(p.top)),base=Math.floor(num(p.base)),baseTop=Math.floor(num(p.baseTop));
    const days=Math.floor(num(p.days)),weeks=num(p.weeks);if(!weeks||days<1||days>7||top>total||baseTop>base||baseTop>top||base-baseTop>total-top)throw Error('영상 목표·기존 예상·주 수·발송 일수를 확인하세요.');
    p={...p,rows:p.rows.filter(r=>r.name.trim())};
    const need=[Math.ceil((top-baseTop)/weeks),Math.ceil((total-top-base+baseTop)/weeks)];
    const allocated=tiers.map((_,t)=>allocate(need[t],p.rows.map(r=>num(r[t?'wLow':'wHigh']))));
    const out=p.rows.filter(r=>r.name.trim()).flatMap((r,i)=>tiers.map((tier,t)=>{
      const v=allocated[t][i], o=r[t?'low':'high']||{},sent=num(o.sent),posted=num(o.videos),req=num(o.requests);
      const rate=sent>0&&posted>0?posted/sent:null, invites=v===0?0:rate?Math.ceil(v/rate):null;
      const capacity=o.pool===''||o.pool==null?null:Math.floor(num(o.pool));
      const limited=invites==null||capacity==null?null:Math.min(invites,capacity);
      const dayField=x=>x!==''&&x!=null&&Number.isFinite(+x)&&+x>=0;
      const hist=observed(o.pairs), pre=hist?.pre??o.pre, post=hist?.post??o.post;
      const known=[pre,post].every(dayField);
      const pilot=o.pilot===''||o.pilot==null?null:Math.floor(num(o.pilot));
      const pilotWeek=pilot==null?null:Math.min(pilot*days,capacity??Infinity);
      const first=known?shift(p.publish,-Math.ceil(num(pre)+num(post))-days+1):'';
      return {name:r.name,tier,v,rate,invites,capacity,limited,daily:invites==null?null:Math.ceil(invites/days),safeDaily:limited==null?null:Math.ceil(limited/days),expected:limited==null?null:Math.floor((rate||0)*limited),sample:limited==null||!sent||o.requests===''||o.requests==null?null:Math.ceil(limited*req/sent),first,known,pre,post,n:hist?.n,pilot,pilotWeek,pilotVideos:pilotWeek==null||rate==null?null:Math.floor(pilotWeek*rate),source:o.source||'',proxy:!!o.proxy};
    }));
    return {need,out,days};
  }
  const defaults=()=>({total:0,top:0,base:0,baseTop:0,weeks:4,days:5,publish:'',rows:[]});
  const read=id=>{try{const p=JSON.parse(localStorage.getItem(key(id)));return p&&Array.isArray(p.rows)?p:defaults();}catch{return defaults();}};
  const N=(n,v,opts='')=>'<input name="'+n+'" type="number" min="0" '+opts+' value="'+esc(v)+'">';
  const F=(n,v)=>'<input name="'+n+'" value="'+esc(v)+'">';
  function mount(root,id,brand,goals,rows){
    if(!root)return;
    let p=read(id);
    const fields=['total','top','base','baseTop','weeks','days','publish'];
    const cohorts=['sent','requests','videos','pool','pre','post','pilot','pairs','proxy','source'];
    const label=(s,input)=>'<label>'+s+input+'</label>';
    function draw(){
      const goalText=goals.filter(g=>g.product==='@shop'&&['videos','t3'].includes(g.metric)).slice().sort((a,b)=>b.end.localeCompare(a.end)).slice(0,4).map(g=>esc((g.metric==='t3'?'T3+ ':'전체 ')+g.target+'편 · '+g.start+'~'+g.end)).join(' / ');
      const actuals=rows.filter(r=>r.product==='@shop'&&(r.m?.videos!=null||r.m?.t3!=null)).slice().sort((a,b)=>b.end.localeCompare(a.end)).slice(0,4).map(r=>esc(r.start+'~'+r.end+' · '+(r.m.videos!=null?'영상 '+r.m.videos+'편 ':'')+(r.m.t3!=null?'T3+ '+r.m.t3+'편':'')+' · '+r.source)).join('<br>');
      root.innerHTML='<div class="sectionhead"><h2>CRUVA 타겟 인비 계획</h2></div><p class="muted">제품·티어별 영상 목표를 주간·일간 초대로 역산합니다. 계산만 하며 CRUVA에 캠페인을 만들거나 발송하지 않습니다.</p>'+
      (p.note?'<p class="next">'+esc(p.note)+'</p>':'')+(goalText?'<p><b>저장된 목표 참고:</b> '+goalText+'</p>':'')+(actuals?'<details><summary>대시보드 영상 실적 참고</summary><p>'+actuals+'</p></details>':'')+
      '<form data-plan><div class="filters">'+label('기간 전체 영상 목표',N('total',p.total))+label('그중 T3 이상 목표',N('top',p.top))+label('기발송·오픈 협업 등 예상 영상',N('base',p.base))+label('그중 T3 이상 예상',N('baseTop',p.baseTop))+label('배분할 주 수',N('weeks',p.weeks,'step="0.1"'))+label('주 발송 일수',N('days',p.days,'max="7"'))+label('영상 게시 목표일 (미국 PT)','<input name="publish" type="date" value="'+esc(p.publish)+'">')+'</div>'+
      '<p class="muted">기존·오픈·유가 예상 영상은 신규 타겟 인비에서 뺍니다. 제품별 비중은 두 티어에서 각각 정규화됩니다. 같은 발송분의 실제 초대와 충분히 지난 영상 수를 입력하세요.</p>'+
      p.rows.map((r,i)=>'<details open class="panel"><summary>'+esc(r.name||'신규 제품')+'</summary><div class="filters">'+label('제품',F(i+'name',r.name))+label('T3 이상 목표 비중',N(i+'wHigh',r.wHigh))+label('T3 미만 목표 비중',N(i+'wLow',r.wLow))+'</div>'+tiers.map((t,j)=>{const k=j?'low':'high',o=r[k]||{},prefix=i+k;return '<b>'+t+'</b><div class="filters">'+label('과거 발송',N(prefix+'sent',o.sent))+label('과거 샘플 신청',N(prefix+'requests',o.requests))+label('과거 게시 영상',N(prefix+'videos',o.videos))+label('중복 제외 발송 가능 인원',N(prefix+'pool',o.pool))+label('초대→샘플 발송 평균 일',N(prefix+'pre',o.pre,'step="0.1"'))+label('샘플 발송→영상 게시 평균 일',N(prefix+'post',o.post,'step="0.1"'))+label('테스트 초대 한도/일',N(prefix+'pilot',o.pilot))+label('실측 날짜 3개씩: 초대일,발송일,첫 게시일','<textarea name="'+prefix+'pairs" rows="2" placeholder="YYYY-MM-DD,YYYY-MM-DD,YYYY-MM-DD">'+esc(o.pairs)+'</textarea>')+label('출처·기간',F(prefix+'source',o.source))+label('대체 표본 / 미성숙 / 중복 미검증','<input name="'+prefix+'proxy" type="checkbox" '+(o.proxy?'checked':'')+'>')+'</div>';}).join('')+'<button type="button" class="button" data-plan-remove="'+i+'">제품 제거</button></details>').join('')+
      '<div class="aux"><button type="button" class="button" data-plan-add>제품 추가</button><button type="submit" class="button primary">계산하고 저장</button><a class="button" target="_blank" rel="noopener noreferrer" href="https://cruva.com/dashboard/automations">CRUVA 캠페인 열기</a></div></form><div data-plan-result aria-live="polite"></div><details><summary>CRUVA 자료 가져오기 / 백업</summary><p class="muted">현재 브랜드 계획만 가져옵니다. 기존 대시보드 매출과 업무는 변경하지 않습니다.</p><form data-plan-import><label>계획 JSON<textarea rows="5" required></textarea></label><button class="button">검토 후 현재 계획으로 저장</button></form><button type="button" class="button" data-plan-copy>현재 계획 JSON 표시</button><textarea data-plan-export hidden readonly rows="5"></textarea></details>';
      calc();
    }
    function calc(){
      const el=root.querySelector('[data-plan-result]');
      if(!p.rows.length){el.textContent='먼저 제품을 추가하거나 CRUVA 자료를 가져오세요.';return;}
      try{const r=plan(p);const all=r.out.filter(x=>x.v>0);const totals=tiers.map((t,i)=>{const xs=all.filter(x=>x.tier===t), ok=xs.length&&xs.every(x=>x.invites!=null)&&xs.reduce((a,x)=>a+x.v,0)===r.need[i];return '<li>'+t+' 주간 '+fmt(r.need[i])+'편 · '+(ok?'초대 '+fmt(xs.reduce((a,x)=>a+x.invites,0))+'건 / 일 '+fmt(xs.reduce((a,x)=>a+x.daily,0))+'건':'초대량 산정에 필요한 비중 또는 전환 자료 부족')+'</li>';}).join('');
      el.innerHTML='<h3>주간 신규 영상과 초대 계획</h3><ul>'+totals+'</ul><p class="muted">예상값은 과거 영상 ÷ 실제 발송으로 계산합니다. 발송 가능량과 주간 목표는 별개이며, 잔여 인원은 제품 간 중복 제거 전에는 합산하지 마세요. 발송 시작일은 설정한 발송일을 연속으로 잡은 역산이며, 주말·휴무에 발송을 쉬면 더 앞당기세요. 평균일은 게시 보장이 아닙니다.</p><div style="overflow-x:auto"><table><thead><tr><th>제품 / 티어</th><th>주 영상</th><th>과거 영상/초대</th><th>필요 초대/주</th><th>필요 초대/일</th><th>테스트 초대/일</th><th>테스트 초대/주</th><th>테스트 예상 영상</th><th>인원 내 초대/일</th><th>가능 영상/주</th><th>예상 샘플 신청</th><th>발송 시작 권장일</th></tr></thead><tbody>'+
      all.map(x=>'<tr><th>'+esc(x.name)+'<small class="celldate">'+esc(x.tier)+(x.proxy?' · 참고 표본':'')+'<br>'+esc(x.source)+'</small></th><td>'+fmt(x.v)+'</td><td>'+(x.rate==null?'—':pct(x.rate,1))+'</td><td>'+fmt(x.invites)+'</td><td>'+fmt(x.daily)+'</td><td>'+fmt(x.pilot)+'</td><td>'+fmt(x.pilotWeek)+'</td><td>'+fmt(x.pilotVideos)+'</td><td>'+fmt(x.safeDaily)+'</td><td>'+fmt(x.expected)+(x.expected!=null&&x.expected<x.v?' · 부족':'')+'</td><td>'+fmt(x.sample)+'</td><td>'+esc(x.first||(!x.known?'실측 평균 필요':'게시일 필요'))+(x.known?'<small class="celldate">발송 '+num(x.pre).toFixed(1)+'일 · 게시 '+num(x.post).toFixed(1)+'일'+(x.n?' · '+x.n+'건 실측':' · 입력 가정')+'</small>':'')+'</td></tr>').join('')+'</tbody></table></div><p class="muted">테스트는 권장 입력값이며, 계정 초대 슬롯과 중복 제거 후에만 실행하세요. 테스트 예상 영상은 누적 전환율로 계산한 최종 기대치로 해당 주 게시 수가 아닙니다. 새 발송 전에는 CRUVA 상단의 주간 제한과 동시 활성 초대 슬롯을 확인하세요. 0건은 실제 0, —는 산정 불가입니다.</p>';
      }catch(e){el.textContent=e.message;}
    }
    function collect(){
      const f=new FormData(root.querySelector('[data-plan]'));
      p={note:p.note||'',...Object.fromEntries(fields.map(k=>[k,f.get(k)])),rows:p.rows.map((r,i)=>({...Object.fromEntries(['name','wHigh','wLow'].map(k=>[k,f.get(i+k)])),...Object.fromEntries(['high','low'].map(t=>[t,Object.fromEntries(cohorts.map(k=>[k,k==='proxy'?f.has(i+t+k):f.get(i+t+k)]))]))}))};
    }
    const save=()=>localStorage.setItem(key(id),JSON.stringify(p));
    root.onsubmit=e=>{e.preventDefault();try{
      if(e.target.matches('[data-plan-import]')){
        const j=JSON.parse(e.target.querySelector('textarea').value);
        if(j.format!=='outreach-plan/1'||j.brand!==brand||!Array.isArray(j.rows)||j.rows.length>30||j.rows.some(r=>!r||typeof r.name!=='string'||r.name.length>160))throw Error('형식과 현재 브랜드가 맞는 계획 JSON이 필요합니다.');
        plan(j);p={...defaults(),...j};save();draw();
      }else{collect();plan(p);save();calc();}
    }catch(err){root.querySelector('[data-plan-result]').textContent=err.message;}};
    root.onclick=e=>{const b=e.target.closest('button');if(!b)return;
      if(b.hasAttribute('data-plan-add')){collect();if(p.rows.length<30){p.rows.push({name:'',wHigh:1,wLow:1,high:{},low:{}});draw();}}
      if(b.hasAttribute('data-plan-remove')){collect();p.rows.splice(Number(b.dataset.planRemove),1);draw();}
      if(b.hasAttribute('data-plan-copy')){const a=root.querySelector('[data-plan-export]');a.hidden=false;a.value=JSON.stringify({format:'outreach-plan/1',brand,...p},null,2);a.select();}
    };
    draw();
  }
  return {mount,plan,allocate};
})();
(() => {
  'use strict';
  const M=ShopOps,$=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const storageKey='brand-growth:ops-desk:1';
  let db={brands:[],records:[]},local={books:{},states:{}},raw=null,broken=false,legacyError=false;
  try{const old=localStorage.getItem('brand-growth-hub:v1');if(old)db=BGStorage.decode(old);}catch{legacyError=true;}
  try{raw=localStorage.getItem(storageKey);if(raw)local=JSON.parse(raw);if(!local.books||!local.states)throw Error();}catch{broken=true;}
  const allBrands=db.brands?.length?db.brands:[{id:'bblab',name:'BB LAB',currency:'USD'}];
  let brands=BG.visibleBrands(allBrands,db,local);
  let brandId=brands[0].id,selected='week',group='sales',query='',filter='open',selectedTaskProduct='',pending=null;
  const legacyCache=new Map();
  const W=OpsWorkflow;
  let trendProduct='@shop',trendMetric='gmv',trendLength=7,campaignId='',draftResult=null;
  function charts(d){
    const names=available();if(trendProduct!=='@shop'&&!names.includes(trendProduct))trendProduct='@shop';
    return '<section class="panel" id="compare">'+OpsTrends.html({rows:d.rows,products:names,product:trendProduct,choice:trendMetric,length:trendLength,esc,name:productName})+'</section><section class="panel" id="channel-mix">'+OpsChannels.channelHtml(d.rows,trendProduct,trendLength,esc)+'</section>';
  }
  function checkLabel(){
    const time=Date.parse(local.queueCheckedAt);
    if(!Number.isFinite(time))return '수집 확인 기록 없음';
    return '마지막 요청함 확인 · '+W.when(local.queueCheckedAt)+' KST';
  }
  function jobLabel(job){
    const started=Date.parse(job?.startedAt||job?.at);
    if(W.waiting(job)&&Number.isFinite(started)&&Date.now()-started>90*60*1000)return '확인 필요 (미반영)';
    return job?.status||'요청 없음';
  }
  function updateInfo(d){
    const job=local.requests?.[brandId];
    const last=d.rows.filter(r=>r.product!=='@shop'&&M.val(r,'gmv')!==null).sort(M.recent)[0];
    const parts=[checkLabel(),job?'최근 요청 '+jobLabel(job):'요청 없음'];
    if(last)parts.push('제품 GMV '+last.end+'까지');
    $('#sync-info').textContent=parts.join('  ·  ');
  }
  function requestPanel(){
    const jobs=Object.entries(local.requests||{}).filter(([id])=>brands.some(b=>b.id===id));
    return '<section class="panel"><div class="sectionhead"><h2>GPT 업데이트 요청함</h2></div><p class="muted">이 요청함은 현재 브라우저에만 저장됩니다. 연결된 수집 작업이 실행되지 않으면 자동 반영되지 않습니다. 대기 중인 요청은 GPT로 이어가거나 원본 파일로 반영할 수 있습니다.</p><div class="queuecheck"><span>'+esc(checkLabel())+'</span>'+'<details><summary>자동 수집 점검</summary>'+btn('요청함 확인 기록','queue-check')+'</details>'+'</div>'+(!jobs.length?'<p>대기 중인 요청이 없습니다.</p>':jobs.map(([bid,j])=>'<article class="job"><b>'+esc(brands.find(b=>b.id===bid).name)+' · '+esc(jobLabel(j))+'</b><small>요청 ID '+esc(j.id)+' · 접수 '+esc(W.when(j.at))+' KST</small>'+(j.checkedAt?'<small>확인 '+esc(W.when(j.checkedAt))+' KST</small>':'')+(j.message?'<p>'+esc(j.message)+'</p>':'')+(W.waiting(j)&&j.lastResult?'<small>직전 요청 '+esc(j.lastResult.status)+' · '+esc(W.when(j.lastResult.at))+' KST</small>':'')+(W.waiting(j)?(j.status==='대기'?btn('수집 시작','job-start',bid):'')+btn('GPT로 이어서 업데이트','job-continue',bid)+btn('확인 필요','job-block',bid):'')+'</article>').join(''))+'</section>';
  }
  function getTask(id){const t=opportunities(data()).find(t=>taskId(t)===id);if(!t)throw Error('업무를 다시 선택해 주세요.');return t;}
  function openFlow(id){
    const t=getTask(id);draftResult=null;
    let flow=local.flows?.[id];
    if(!flow){persist(n=>{n.flows||={};n.flows[id]={run:crypto.randomUUID()};n.states[id]='진행 중';});flow=local.flows[id];}
    const rows=data().rows.filter(r=>r.product===t.product);
    const context=['gmv','videos','shipped','sentInvites','invited','impressions','clicks','affCtr','ctor'].map(k=>{const r=M.find(rows,k,x=>x.start===t.start&&x.end===t.end);return r?M.fields[k][0]+' '+display(r,k)+' ('+date(r)+' · '+r.source+')':'';}).filter(Boolean).join(' / ')||'업무의 시작 근거 참조';
    const ask=W.prompt(t,active().name,productName(t.product),flow.run,context),r=flow.result;
    const outcome=r?'<section class="next"><h3>결과와 다음 업무</h3><b>'+esc(W.outcome(r))+'</b><p>'+esc(r.summary)+'</p>'+resultHtml(r)+measuredChanges(t,r)+'<p>실행 보드에 후속 업무를 등록했습니다.</p></section>':'';
    dialog(t.title,'<p>'+esc(productName(t.product))+' · '+esc(date(t))+'</p>'+outcome+'<h3>1. 업무 프롬프트</h3><p>아래 내용을 복사해 GPT에 전달하세요. 결과의 실행 ID로 이 업무에 연결합니다.</p><textarea id="taskprompt" rows="7" readonly></textarea><div class="aux">'+btn('프롬프트 복사','copy-prompt')+'<a class="button" href="https://chatgpt.com/" target="_blank" rel="noopener">GPT 열기</a></div>'+(r?'':'<h3>2. GPT 결과 전달</h3><p>GPT 답변 마지막의 JSON을 아래에 붙여넣고 검토하세요.</p><textarea id="taskresult" rows="6" placeholder="GPT 결과 JSON"></textarea><div class="aux">'+btn('결과 검토','review-result',id)+'</div><div id="result-preview" aria-live="polite"></div>'));$('#taskprompt').value=ask;const link=$('#dialog a[href="https://chatgpt.com/"]');if(link){gptLink(link,ask);link.textContent='프롬프트로 GPT 열기';link.title='업무 내용과 지표가 ChatGPT에 전달됩니다';}
  }
  function measuredChanges(t,result){
    const rows=data().rows.filter(x=>x.product===t.product);
    const changes=[];
    for(const k of ['gmv','affGmv','videos','shipped','sentInvites','invited','impressions','clicks','affImpressions','affClicks','ctor']){
      const matches=rows.filter(x=>x.start===result.start&&x.end===result.end&&M.val(x,k)!==null);
      for(const x of matches){const prev=M.previous(rows,x,k);if(!prev)continue;
        const now=M.val(x,k),before=M.val(prev,k),diff=now-before,unit=M.fields[k][1];
        const delta=unit==='%'?(diff>0?'+':'')+diff.toFixed(2)+'%p':before>0?((diff>0?'+':'')+(100*diff/before).toFixed(1)+'%'):(now?'이전 0에서 발생':'두 기간 모두 0');
        changes.push('<tr><th>'+M.fields[k][0]+'</th><td>'+display(prev,k)+'</td><td>'+display(x,k)+'</td><td>'+esc(delta)+'</td></tr>');break;
      }
    }
    return changes.length?'<details open><summary>저장된 원본으로 검산한 전기 대비 변화</summary><div class="tablebox"><table><thead><tr><th>지표</th><th>직전 동일 기간</th><th>결과 기간</th><th>증감</th></tr></thead><tbody>'+changes.join('')+'</tbody></table></div></details>':'<p class="muted">결과 기간과 비교할 동일 출처의 직전 집계가 없습니다.</p>';
  }
  function resultHtml(r){return '<p>'+esc(M.when(r.start,r.end))+' · '+esc(r.source)+'</p>'+r.measures.map(x=>'<p><b>'+esc(x.label)+'</b> '+esc(x.value)+' '+esc(x.unit)+'</p>').join('')+(r.hypothesis?'<p><b>해석</b> '+esc(r.hypothesis)+'</p>':'')+(r.missing.length?'<p><b>필요 자료</b> '+esc(r.missing.join(', '))+'</p>':'')+'<p><b>다음 행동</b> '+esc(r.next)+'</p><p><b>확인 지표</b> '+esc(r.verify)+'</p>';}
  function handleFlow(cmd,id){
    if(cmd==='sync-info'){go('actions');requestAnimationFrame(()=>document.querySelector('.queuecheck')?.scrollIntoView({block:'center'}));}
    if(cmd==='queue-check'){persist(n=>{n.queueCheckedAt=new Date().toISOString();});render();toast('이 브라우저의 요청함 확인 시각을 기록했습니다.');}
    if(cmd==='refresh'||cmd==='job-continue'){
      if(cmd==='job-continue'&&id!==brandId){brandId=id;trendProduct='@shop';campaignId='';selected='week';query='';selectedTaskProduct='';}
      if(!W.waiting(local.requests?.[brandId]))persist(n=>{
        n.requests||={};if(W.waiting(n.requests[brandId]))return;
        const previous=n.requests[brandId],job=W.begin(previous);
        if(previous?.checkedAt)job.lastResult={status:previous.status,at:previous.checkedAt,message:previous.message};
        n.requests[brandId]=job;
      });
      render();refreshDialog(local.requests[brandId]);
    }
    if(cmd==='job-start'){persist(n=>{const j=n.requests[id];if(j.status==='대기'){j.status='수집 중';j.startedAt=new Date().toISOString();}});render();}
    if(cmd==='job-block'){dialog('확인 필요한 사유','<form id="blockform"><label>사유<input name="reason" required maxlength="500"></label><button class="button">저장</button></form>');$('#blockform').onsubmit=e=>{e.preventDefault();try{const reason=new FormData(e.target).get('reason');persist(n=>{const j=n.requests[id];if(!W.waiting(j))throw Error('종료된 요청입니다.');Object.assign(j,{status:'확인 필요',message:reason,checkedAt:new Date().toISOString()});});$('#dialog').close();render();}catch(err){toast(err.message);}};}
    if(cmd==='calendar'){go('actions');requestAnimationFrame(()=>$('#campaigns')?.scrollIntoView());}
    if(cmd==='trend'){trendMetric=id;render();}
    if(cmd==='trend-product-detail'){trendProduct=id;$('#dialog').close();go('products');render();$('#compare')?.scrollIntoView();}
    if(cmd==='work'){openFlow(id);render();}
    if(cmd==='copy-prompt'){const box=$('#taskprompt');box.select();navigator.clipboard?.writeText(box.value).then(()=>toast('프롬프트를 복사했습니다.')).catch(()=>toast('선택한 프롬프트를 Ctrl+C로 복사하세요.'));}
    if(cmd==='review-result'){const flow=local.flows[id],r=W.parse($('#taskresult').value,flow.run);draftResult={id,r,input:$('#taskresult').value};$('#result-preview').innerHTML='<h3>3. 결과 확인</h3><p>'+esc(r.summary)+'</p>'+resultHtml(r)+measuredChanges(getTask(id),r)+btn('결과 저장·후속 업무 만들기','save-result',id,'primary');}
    if(cmd==='save-result'){
      if(draftResult?.id!==id||draftResult.input!==$('#taskresult').value)throw Error('변경된 결과를 다시 검토하세요.');
      const t=getTask(id),r=draftResult.r;persist(n=>{const f=n.flows[id];if(f.result||r.runId!==f.run)throw Error('이미 저장했거나 다른 업무의 결과입니다.');f.result=r;n.states[id]=r.status==='done'?'완료':'확인 필요';const follow=W.follow(t,r,f.run);n.books[brandId]=M.merge(n.books[brandId],{brand:active().name,rows:[],tasks:[follow]});});openFlow(id);render();toast('결과와 후속 업무를 저장했습니다.');
    }
  }
  function active(){return brands.find(b=>b.id===brandId);}
  let lastData;
  function data(){
    const cutoff=M.pacificDate(),book=local.books[brandId];
    if(lastData?.id===brandId&&lastData.book===book&&lastData.cutoff===cutoff)return lastData.value;
    if(!legacyCache.has(brandId))legacyCache.set(brandId,M.legacy(db,brandId));
    const old=legacyCache.get(brandId);
    const withheld=new Set(book?.withheld||[]);const rows=[...(book?.rows||[]),...old.rows].filter(r=>M.closed(r,cutoff)&&!withheld.has(M.rowKey(r)));
    const value={rows,goals:M.unique([...old.goals,...(book?.goals||[])],M.goalKey),tasks:book?.tasks||[],campaigns:book?.campaigns||[]};
    lastData={id:brandId,book,cutoff,value};return value;
  }
  function persist(change){
    if(broken)throw Error('운영 자료를 읽을 수 없어 저장을 중단했습니다.');
    if(localStorage.getItem(storageKey)!==raw)throw Error('다른 탭에서 저장했습니다. 새로고침 후 다시 시도해 주세요.');
    const next=structuredClone(local);change(next);const json=JSON.stringify(next);localStorage.setItem(storageKey,json);raw=json;local=next;
  }
  const available=()=>[...new Map(data().rows.filter(r=>r.product!=='@shop').map(r=>[r.product,r])).keys()];
  function productName(id){
    if(id==='@shop')return '숍 전체';const r=data().rows.find(r=>r.product===id);return r?.name||data().goals.find(g=>g.product===id)?.name||id;
  }
  const date=r=>r?M.when(r.start,r.end):'확인 자료 없음';
  const display=(r,k)=>r?M.fmt(k,M.val(r,k),r.cc):'—';
  const small=r=>r?r.start.slice(5).replace('-','/')+' – '+r.end.slice(5).replace('-','/'):'확인 자료 없음';
  const badge=(s,c='')=>'<span class="pill '+c+'">'+esc(s)+'</span>';
  const btn=(s,cmd,id='',cls='')=>'<button class="button '+cls+'" data-cmd="'+esc(cmd)+'" data-id="'+esc(id)+'">'+esc(s)+'</button>';
  function toast(s){const t=$('#status');t.textContent=s;t.classList.add('on');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove('on'),4000);}
  function dialog(name,html){const box=$('#dialog');$('#dialogtitle').textContent=name;$('#dialogbody').innerHTML=html;if(!box.open)box.showModal();box.scrollTop=0;}
  function source(r){return r?'<span class="source" title="'+esc(r.source)+'">'+esc(date(r))+' · '+esc(r.source)+'</span>':'';}
  function heading(name,sub,side=''){return '<div class="pagehead"><div><h1>'+name+'</h1><p>'+esc(sub)+'</p></div>'+side+'</div>';}
  function card(label,r,k,detail=''){if(!r)return '';return '<article class="kpi"><span>'+label+'</span><strong>'+display(r,k)+'</strong><small>'+esc(small(r))+(r?.provisional?' · 잠정':'')+'</small>'+detail+'</article>';}
  function goalItem(g,rows){
    const r=M.actual(rows,g)??(g.weeklyContact?M.find(rows,g.metric,x=>x.product===g.product&&x.start>g.start&&x.end<=g.end):null),value=M.val(r,g.metric);
    const partial=!!(g.weeklyContact&&r&&r.start>g.start);
    const target=M.fmt(g.metric,g.target,g.cc),label=g.metric==='gmv'&&r&&g.product==='@shop'?esc(M.gmvScope(r))+' GMV':esc(productName(g.product))+' · '+M.fields[g.metric][0]+(g.metric==='contacted'&&(g.weeklyContact||M.isWeek(g))?' (주간)':'');
    const dates='<small>목표 기간 '+esc(date(g))+'</small>';
    if(value===null)return '<div class="goal"><div class="line"><b>'+label+'</b>'+badge('실적 확인 전')+'</div><strong>목표 '+target+'</strong>'+dates+'</div>';
    const ratio=100*value/g.target;
    const gap=value===g.target?'목표 도달':M.fmt(g.metric,Math.abs(value-g.target),g.cc)+(value>g.target?' 초과':' 남음');
    const share=g.metric==='t3'&&r.m.videos>0?' · 전체 게시 영상 '+display(r,'videos')+' 중 '+(100*value/r.m.videos).toFixed(2)+'%':'';
    return '<div class="goal"><div class="line"><b>'+label+'</b>'+badge(ratio>=100?'달성':partial?'일부 기간 기준':r.end===g.end?'미달':'집계 중',ratio>=100?'green':'')+'</div><div class="line"><span>'+display(r,g.metric)+' / '+target+'</span><strong>'+ratio.toFixed(1)+'%</strong></div><progress max="100" value="'+Math.min(100,ratio)+'"></progress><small>'+esc(gap)+' · '+(partial?esc(date(r))+'만 확인':esc(r.end)+'까지 확인')+esc(share)+'</small> '+dates+'</div>';
  }
  function currentGoals(id){
    const seen=new Set();
    const latest=goalsFor(id).filter(g=>{
      const key=[g.metric,M.isWeek(g)?'week':M.fullMonth(g)?'month':M.days(g.start,g.end),g.cc||'USD'].join('|');
      if(seen.has(key))return false;
      seen.add(key);return true;
    });
    // Retire this weekly target without resurfacing an older week or deleting history.
    return latest.filter(g=>!(brandId==="bblab" && id==="@shop" && g.metric==="contacted" && g.start==="2026-11-22" && g.end==="2026-11-28" && g.target===40000));
  }
  function goalsFor(id){
    const goals=data().goals.filter(g=>g.product===id).map(g=>{
      // Count unique contacts in month-aligned periods. Never sum overlapping reports.
      if(brandId!=='bblab'||id!=='@shop'||g.metric!=='contacted'||g.target!==31600||g.start!=='2026-12-01'||g.end!=='2026-12-31')return g;
      const today=M.pacificDate(),day=Number(today.slice(-2));
      const start=M.shift(today,-((day-1)%7));
      let end=M.shift(start,6);
      while(end.slice(0,7)!==start.slice(0,7))end=M.shift(end,-1);
      return {...g,start,end,weeklyContact:true};
    });
    return goals.sort((a,b)=>b.end.localeCompare(a.end)||b.start.localeCompare(a.start));
  }
  function opportunities(d){
    const list=[...d.tasks],shop=d.rows.filter(r=>r.product==='@shop');
    const reach=M.find(shop,'invited',M.isWeek),prior=M.previous(shop,reach,'invited');
    if(prior&&reach.m.invited<prior.m.invited)list.push({key:'weekly-invites',product:'@shop',title:'줄어든 주간 초대 복구',...pickDates(reach),evidence:'전주 '+display(prior,'invited')+'에서 '+display(reach,'invited')+'으로 감소했습니다.',next:'발송 일정을 열어 중단·소진된 캠페인과 중복 제외 인원을 확인하세요.',verify:'다음 완료 주의 고유 초대 인원과 실제 수락 건수',source:reach.source,route:'outreach'});
    const exact=M.find(shop,'invited',M.isWeek);
    if(exact&&!shop.some(r=>M.stamp(r)===M.stamp(exact)&&M.val(r,'acceptRate')!==null))list.push({key:'get-accepted',product:'@shop',...pickDates(exact),title:'주간 초대 수락 집계',evidence:display(exact,'invited')+' 초대. 같은 발송분의 수락 건수가 필요합니다.',next:'Target collaboration에서 발송 주차와 초대 ID를 고정하고 발송 건수·수락 건수를 확인하세요.',verify:'초대 수락률 = 수락한 초대 건수 ÷ 같은 발송분의 초대 건수',source:exact.source,route:'outreach'});
    const prods=available();
    for(const id of prods){
      if(list.some(t=>t.product===id))continue;
      const rows=d.rows.filter(r=>r.product===id),r=M.find(rows,'affClicks');
      if(r&&r.m.affClicks>0&&r.m.affOrders===0)list.push({key:'clicked-no-orders',product:id,...pickDates(r),title:'클릭 후 주문 경로 점검',evidence:display(r,'affClicks')+' 클릭에서 제휴 주문 0건입니다.',next:'같은 기간의 상품 상세·배송비·재고와 제품 링크를 확인하세요.',verify:'다음 동일 길이 기간의 제휴 주문 및 클릭 후 주문율',source:r.source,route:'product'});
    }
    return list.sort((a,b)=>b.end.localeCompare(a.end)||b.start.localeCompare(a.start));
  }
  function pickDates(r){return {start:r.start,end:r.end};}
  const taskId=t=>JSON.stringify([brandId,t.product,t.key,t.start,t.end]);
  function taskStatus(t){return local.states[taskId(t)]||'대기';}
  const routes={product:['Seller Center','https://seller-us.tiktok.com/'],outreach:['초대 캠페인','https://cruva.com/dashboard/campaigns'],video:['게시 영상','https://cruva.com/dashboard/videos'],sample:['Seller Center','https://seller-us.tiktok.com/']};
  const linkFor=t=>routes[t.route]||routes.product;
  function taskProduct(id){
    const name=productName(id);
    if(name.length<38)return name;
    const short=name.replace(/^\[[^\]]+\]\s*/,'').split(',')[0];
    return short.length>48?short.slice(0,47)+'…':short;
  }
  function taskList(tasks,short=false){
    if(!tasks.length)return '<div class="empty">이 조건의 업무가 없습니다.</div>';
    return tasks.map(t=>{
      const st=taskStatus(t),link=linkFor(t),name=taskProduct(t.product);
      const action=t.key.startsWith('follow-')?t.title.split(' · ')[0]:t.title;
      const lastWord=name.split(' ').at(-1);
      const shortAction=lastWord!==name&&action.startsWith(lastWord+' ')?action.slice(lastWord.length+1):action;
      const title=action.startsWith(name)?action:name+' · '+shortAction;
      return '<article class="task" data-task-key="'+esc(taskId(t))+'" tabindex="-1"><div class="taskbody"><div class="taskmeta">'+badge(st,st==='완료'?'green':'')+'<span>'+esc(small(t))+'</span></div><h3 title="'+esc(productName(t.product))+'">'+esc(title)+'</h3><p>'+esc(t.evidence)+'</p>'+(short?'':'<div class="next"><b>할 일</b> '+esc(t.next)+'<br><b>확인 지표</b> '+esc(t.verify)+'</div><details><summary>판단 근거</summary><p>'+esc(date(t))+' · '+esc(t.source||'운영 기록')+'</p></details>')+'</div><div class="tasktools">'+(short?btn('업무 보기','show-task',taskId(t)):'<a class="button" href="'+link[1]+'" target="_blank" rel="noopener noreferrer">'+link[0]+' 열기</a>'+btn(st==='대기'?'시작':local.flows?.[taskId(t)]?.result?'결과 보기':'프롬프트·결과','work',taskId(t),'primary'))+'</div></article>';
    }).join('');
  }

  function decisionCards(d,w,prev,list){
    const task=list[0];
    const shop=d.rows.filter(r=>r.product==='@shop');
    const video=M.find(shop,'videos',M.isMonth);
    const comparison=w&&prev?'동일 기준 직전 주와 비교 가능':w?'직전 동일 기준 자료 필요':'마감 주간 GMV 자료 필요';
    const block=(label,body,detail,action)=>'<article class="goal"><h3>'+esc(label)+'</h3><p>'+esc(body)+'</p><p class="muted">'+esc(detail)+'</p>'+action+'</article>';
    return '<section class="panel" id="decision-desk" aria-labelledby="decision-title"><div class="sectionhead"><h2 id="decision-title">오늘 무엇부터 볼까요?</h2></div><p class="muted">숫자는 마감된 운영 기록에서만 표시합니다. 관측과 원인 가설을 구분하고, 확인한 뒤 다음 행동을 정하세요.</p><div class="minigrid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr))">'+
      block('매출 변동 확인',w?'주간 '+M.gmvScope(w)+' GMV '+display(w,'gmv')+' · '+date(w):'저장된 마감 주간 GMV가 없습니다.',comparison+(w?' · '+(w.source||'운영 기록'):''),btn(w?'증감·채널 확인':'자료 가져오기',w?'decision-sales':'data'))+
      block('시딩·초대량 계획',video?'월 영상 '+display(video,'videos')+' · '+date(video):'월 영상 실적이 아직 확인되지 않았습니다.',(video?(video.source||'운영 기록')+' · ':'')+'영상 수만으로 시딩 효과를 판단하지 않습니다. 같은 발송분의 초대·영상과 소요 일수로 역산하세요.',btn('CRUVA 계획 열기','decision-outreach'))+
      block('다음 확인 업무',task?task.title:'현재 미완료 업무가 없습니다.',task?(task.source||'운영 기록')+' · '+date(task)+' · '+task.evidence:'자료를 반영한 뒤 실행 보드에서 확인하세요.',task?btn('근거·확인 지표 보기','show-task',taskId(task),'primary'):btn('실행 보드 열기','actions'))+
      '</div></section>';
  }
  function jumpPanel(id){
    const panel=document.getElementById(id);if(!panel)return;
    panel.setAttribute('tabindex','-1');
    panel.focus({preventScroll:true});
    panel.scrollIntoView({block:'start'});
  }
  function overview(d){
    const shop=d.rows.filter(r=>r.product==='@shop');
    const w=M.gmvForPeriod(shop,M.isWeek),prev=M.previous(shop,w,'gmv');
    const month=M.gmvForPeriod(shop,M.fullMonth),r30=M.gmvForPeriod(shop,M.is30);
    const latestMonth=M.gmvForPeriod(shop,M.isMonth),vid=M.find(shop,'videos',M.isMonth);
    const monthCard=(r,kind)=>r?card(Number(r.start.slice(5,7))+'월 '+kind+' GMV',r,'gmv','<small>'+esc(M.gmvScope(r))+'</small>'):'';
    const delta=prev?w.m.gmv-prev.m.gmv:null,growth=prev?.m.gmv?delta/prev.m.gmv*100:null;
    const g=currentGoals('@shop');
    const outreach=M.find(shop,'invited',M.isWeek);
    const list=opportunities(d).filter(t=>taskStatus(t)!=='완료');
    const topperiod=defaultPeriod(d.rows),periodRows=d.rows.filter(r=>r.product!=='@shop'&&M.stamp(r)===topperiod);
    const top=groupRows(periodRows).map(x=>({id:x.id,r:M.find(x.rows,'gmv')})).filter(x=>x.r).sort((a,b)=>b.r.m.gmv-a.r.m.gmv).slice(0,5);
    return heading('운영 요약',active().name+' · 미국 현지 마감일 기준 · 지표별 원본 기간 표시',btn('캠페인 일정·성과','calendar'))+
    '<div class="kpis"><article class="hero"><span>주간 GMV</span><strong>'+display(w,'gmv')+'</strong><small>'+esc(small(w))+(w?' · '+esc(M.gmvScope(w)):'')+'</small>'+(delta===null?'':'<div class="delta">'+(delta>=0?'+':'−')+M.fmt('gmv',Math.abs(delta),w.cc)+(growth===null?'':' ('+(growth>=0?'+':'')+growth.toFixed(1)+'%)')+' · 전주 대비</div>')+'</article>'+monthCard(latestMonth&&!M.fullMonth(latestMonth)?latestMonth:null,'누적')+card('최근 30일 GMV',r30,'gmv',r30?'<small>'+esc(M.gmvScope(r30))+'</small>':'')+monthCard(month,'마감')+card('월 게시 영상',vid,'videos')+'</div>'+
    decisionCards(d,w,prev,list)+'<div class="split"><section class="panel"><div class="sectionhead"><h2>제품 매출 순위</h2>'+btn('전체 제품','products',topperiod)+'</div><small>'+esc(top[0]?date(top[0].r)+' · 조회된 제품':'제품별 GMV 자료 필요')+'</small><div class="rank">'+(top.length?top.map((x,i)=>'<button class="rankrow" data-period="'+esc(topperiod)+'" data-cmd="product" data-id="'+esc(x.id)+'"><span class="rankno">'+(i+1)+'</span><span class="rankname">'+esc(productName(x.id))+'<i style="width:'+Math.max(0,Math.min(100,top[0].r.m.gmv?100*x.r.m.gmv/top[0].r.m.gmv:0))+'%"></i></span><b>'+display(x.r,'gmv')+'</b></button>').join(''):'<p class="empty">제품 실적 파일을 가져오면 매출 순위를 볼 수 있습니다.</p>')+'</div></section>'+
    '<section class="panel"><div class="sectionhead"><h2>목표 진행률</h2>'+btn('목표 설정','goal','@shop')+'</div>'+(g.length?g.map(x=>goalItem(x,d.rows)).join(''):'<p class="empty">확정된 목표와 기간을 입력하세요.</p>')+'</section></div>'+
    charts(d)+'<section class="panel"><div class="sectionhead"><h2>주간 크리에이터 초대</h2><small>'+esc(date(outreach))+'</small></div>'+mini(shop.filter(r=>outreach&&r.start===outreach.start&&r.end===outreach.end),['contacted','invited','acceptRate','requested','received','selling'])+(outreach?missingRates(shop.filter(r=>M.stamp(r)===M.stamp(outreach)),['acceptRate']):'')+'</section>'+
    '<section class="panel"><div class="sectionhead"><h2>샘플 발송과 콘텐츠 이행</h2></div>'+supplySummary(shop)+'</section>'+
    '<section class="panel"><div class="sectionhead"><h2>먼저 처리할 업무</h2>'+btn('실행 보드','actions')+'</div>'+taskList(list.slice(0,3),true)+'</section>'+
    '<details class="panel"><summary>요약 지표 출처</summary>'+[w,latestMonth,r30,month,vid,outreach].filter(Boolean).map(r=>'<p>'+source(r)+'</p>').join('')+'</details>';
  }
  function missingRates(rows,keys){
    const missing=keys.filter(k=>!M.find(rows,k));
    if(!missing.length)return '';
    const requirements={acceptRate:'초대 수락률은 같은 발송분의 초대·수락 건수',uploadRate:'샘플 영상 게시율은 게시 기한이 지난 수령분의 게시 완료·대상 건수'};
    return '<p class="coverage"><b>집계 대기</b> '+missing.map(k=>requirements[k]).join(' / ')+' 확인 필요</p>';
  }
  function supplySummary(shop){const keys=['shipped','delivered','fulfillmentRate','uploadRate'];return '<div class="minigrid">'+keys.filter(k=>M.find(shop,k)).map(k=>{const r=M.find(shop,k);return '<div><small>'+M.fields[k][0]+'</small><b>'+display(r,k)+'</b><small>'+esc(small(r))+'</small></div>';}).join('')+'</div><small>콘텐츠 이행 집계에는 영상과 LIVE가 포함됩니다.</small>'+missingRates(shop,['uploadRate']);}
  function groupRows(rows){const m=new Map();for(const r of rows){if(!m.has(r.product))m.set(r.product,[]);m.get(r.product).push(r);}return [...m].map(([id,rows])=>({id,rows}));}
  function defaultPeriod(rows){
    const r=rows.filter(r=>r.product!=='@shop'&&M.val(r,'gmv')!==null&&M.is30(r)).sort(M.recent)[0]||rows.filter(r=>r.product!=='@shop'&&M.days(r.start,r.end)>1).sort(M.recent)[0]||rows.find(r=>r.product!=='@shop');return r?M.stamp(r):'';
  }
  function mini(rows,keys){return '<div class="minigrid">'+keys.filter(k=>M.find(rows,k)).map(k=>{const r=M.find(rows,k);return '<div><small>'+M.fields[k][0]+'</small><b>'+display(r,k)+'</b></div>';}).join('')+'</div>';}
  function comparison(history,r,k){
    if(!r)return '';
    const result=M.change(history,r,k);
    const latest=selected==='latest'?'<small class="celldate">'+esc(small(r))+'</small>':'';
    const current='<strong class="metric-value" title="'+esc(date(r)+' · '+r.source)+'">'+display(r,k)+'</strong>'+latest;
    if(!result)return current+'<small class="celldate">직전 자료 없음</small>';
    const {prior,before,difference,relative}=result;
    const arrow=difference>0?'▲ +':difference<0?'▼ −':'';
    const percentage=M.fields[k][1]==='%';
    const delta=difference===0?'보합':percentage?arrow+Math.abs(difference).toLocaleString('ko-KR',{maximumFractionDigits:2})+'%p':arrow+M.fmt(k,Math.abs(difference),r.cc)+(relative===null?' · 이전 0': ' ('+(difference>0?'+':'−')+Math.abs(relative).toFixed(1)+'%)');
    return current+'<span class="metric-change '+(difference>0?'rise':difference<0?'fall':'flat')+'">'+esc(delta)+'</span><small class="celldate" title="'+esc(date(prior)+' · '+prior.source)+'">직전 '+M.fmt(k,before,prior.cc)+'</small>';
  }
  const subscriptionKeys=['subGmv','subOrders','subNew','subShare','subRetention','subAov','subActiveAvg','subSubscribersAvg','subOrdersPerSubscriber'];
  function subscriptionGuide(){
    return '<details class="subguide"><summary>구독 구매 지표 읽는 법</summary><dl><dt>구독 GMV · 주문 · 객단가</dt><dd>구독 구매로 발생한 GMV와 주문 건수입니다. 객단가는 구독 주문 한 건당 평균 금액입니다.</dd><dt>신규 구독 · 활성 구독 · 활성 구독자</dt><dd>신규는 기간 중 시작한 구독 건수입니다. 활성 구독과 활성 구독자는 선택 기간의 일평균입니다. 고객 한 명이 여러 제품을 구독할 수 있습니다.</dd><dt>유지율 · 구독자당 주문</dt><dd>유지율은 Seller Center에 표시된 구독 유지 지표입니다. 구독자당 주문은 구독자 한 명당 평균 주문 횟수입니다. 최초 결제와 정기 재결제의 구분은 원본의 주문 유형별 내역에서 확인하세요.</dd><dt>구독 매출 비중</dt><dd>선택 제품 또는 숍 GMV에서 구독 구매가 차지하는 비율입니다. 비중과 유지율의 직전 기간 차이는 %p로 표시합니다.</dd></dl><a href="https://seller-global-us.tiktok.com/compass/product-subscription-analysis?shop_region=US" target="_blank" rel="noopener">Seller Center 구독 분석 열기 ↗</a></details>';
  }
  const groups={sales:['gmv','videos','orders','items','affGmv','eligibleGmv'],supply:['shipped','sentInvites','acceptRate','produced','videos','soldVideos','uploadRate'],traffic:['impressions','clicks','ctr','affImpressions','affClicks','affCtr','ctor'],subscriptions:subscriptionKeys};
  function chooseWeek(rows){
    const week=M.find(rows,'gmv',M.isWeek)||rows.filter(M.isWeek).sort(M.recent)[0];
    return week?M.stamp(week):'latest';
  }
  function products(d){
    const rows=d.rows.filter(r=>r.product!=='@shop'),history=new Map(groupRows(rows).map(x=>[x.id,x.rows]));
    const periods=M.unique(rows.slice().sort(M.recent),M.stamp);
    if(selected==='week')selected=chooseWeek(rows);
    if(selected!=='latest'&&!periods.some(r=>M.stamp(r)===selected))selected='latest';
    const scope=list=>selected==='latest'?list:list.filter(r=>M.stamp(r)===selected);
    const scoped=scope(rows),keys=groups[group].filter(k=>scoped.some(r=>M.val(r,k)!==null));
    const rank=x=>M.find(x.rows,group==='subscriptions'?'subGmv':'gmv')?.m[group==='subscriptions'?'subGmv':'gmv']??-1;
    const entries=groupRows(scoped).filter(x=>keys.some(k=>M.find(x.rows,k))).sort((a,b)=>rank(b)-rank(a));
    const picked=periods.find(r=>M.stamp(r)===selected);
    const prevLabel=picked?'직전 비교 '+M.when(M.shift(picked.start,-M.days(picked.start,picked.end)),M.shift(picked.start,-1)):'각 지표 아래에 비교값을 표시합니다.';
    const opts='<option value="latest" '+(selected==='latest'?'selected':'')+'>지표별 최근값</option>'+periods.map(r=>'<option value="'+M.stamp(r)+'" '+(M.stamp(r)===selected?'selected':'')+'>'+esc(date(r))+' · '+M.days(r.start,r.end)+'일</option>').join('');
    const tab=(k,l)=>'<button class="'+(group===k?'picked':'')+'" data-cmd="group" data-id="'+k+'" aria-pressed="'+(group===k)+'">'+l+'</button>';
    const t3=currentGoals('@shop').find(g=>g.metric==='t3');
    const cells=(list,all)=>keys.map(k=>'<td>'+comparison(all,M.find(list,k),k)+'</td>').join('');
    const shop=d.rows.filter(r=>r.product==='@shop'),sum=scope(shop),total=group==='subscriptions'&&M.find(sum,'subGmv')?'<tr class="shoprow"><th scope="row">숍 전체</th>'+cells(sum,shop)+'</tr>':'';
    const table='<div class="tablebox product-scroll" tabindex="0" role="region" aria-label="제품 성과 비교표, 좌우로 스크롤"><table class="performance"><thead><tr><th>제품</th>'+keys.map(k=>'<th>'+M.fields[k][0]+'</th>').join('')+'</tr></thead><tbody>'+total+entries.map(x=>'<tr data-search="'+esc((productName(x.id)+' '+x.id).toLowerCase())+'"><td><button class="name" data-cmd="product" data-id="'+esc(x.id)+'">'+esc(productName(x.id))+'</button></td>'+cells(x.rows,history.get(x.id))+'</tr>').join('')+'</tbody></table></div>';
    return heading('제품 성과','제품별 실적과 직전 동일 기간의 변화를 확인하세요.')+(t3?'<section class="panel tiergoal">'+goalItem(t3,d.rows)+'</section>':'')+
      '<section class="panel"><div class="filters"><label>조회 기간<select id="period">'+opts+'</select></label><label>제품 검색<input id="search" placeholder="제품명 또는 ID" value="'+esc(query)+'"></label></div><div class="seg">'+tab('sales','매출·영상')+tab('supply','샘플·초대')+tab('traffic','노출·클릭')+tab('subscriptions','구독 구매')+'</div><p class="periodnote">'+esc(prevLabel)+'</p><small class="scrollhint">제품명은 고정됩니다. 옆으로 밀어 다른 지표를 보세요.</small>'+table+(group==='supply'?missingRates(scoped,['acceptRate','uploadRate']):'')+'<p class="muted" id="count"></p>'+(group==='subscriptions'?subscriptionGuide():'<small>제휴 매출은 상품 GMV에 포함될 수 있습니다.</small>')+'</section>'+charts(d);
  }
  function filterRows(){let n=0;for(const tr of document.querySelectorAll('tr[data-search]')){tr.hidden=!tr.dataset.search.includes(query.trim().toLowerCase());if(!tr.hidden)n++;}if($('#count'))$('#count').textContent=n?'표시된 제품 '+n+'개':'조건에 맞는 제품이 없습니다.';}
  function productDetail(id,rankPeriod){
    const d=data(),rows=d.rows.filter(r=>r.product===id),gs=currentGoals(id),ts=opportunities(d).filter(t=>t.product===id);
    const period=rankPeriod||(selected==='week'?chooseWeek(d.rows.filter(r=>r.product!=='@shop')):selected);
    const scope=period==='latest'?rows:rows.filter(r=>M.stamp(r)===period);
    const tr=Object.keys(M.fields).map(k=>{
      const r=M.find(scope,k);return r?'<tr><th>'+M.fields[k][0]+'</th><td>'+comparison(rows,r,k)+'</td><td>'+source(r)+'</td></tr>':'';
    }).join('');
    const periodName=period==='latest'?'지표별 최근값':period.split('|').join(' ~ ');
    dialog(productName(id),btn('이 제품 증감·채널 보기','trend-product-detail',id)+'<p class="muted">제품 '+esc(id)+'</p><h3>'+esc(periodName)+'</h3><div class="tablebox"><table class="details"><thead><tr><th>지표</th><th>실적 · 직전 대비</th><th>기간 · 출처</th></tr></thead><tbody>'+tr+'</tbody></table></div>'+(M.find(scope,'subGmv')?subscriptionGuide():'')+'<div class="sectionhead"><h3>제품 목표</h3>'+btn('목표 설정','goal',id)+'</div>'+(gs.length?gs.map(g=>goalItem(g,rows)).join(''):'<p class="muted">등록된 제품 목표가 없습니다.</p>')+'<h3>제품별 다음 업무</h3>'+(ts.length?taskList(ts.slice(0,2),true):'<p class="muted">등록된 후속 업무가 없습니다.</p>')+btn('지표 입력','metric',id));
  }
  let focusTask='',focusPanel='';
  function board(d){
    const tasks=opportunities(d),opts=M.unique(tasks.map(t=>t.product),x=>x);
    const filtered=tasks.filter(t=>(!selectedTaskProduct||selectedTaskProduct===t.product)&&(filter==='all'||(filter==='done'?taskStatus(t)==='완료':taskStatus(t)!=='완료')));
    return heading('실행 보드','근거를 확인한 뒤 담당 화면으로 이동하고 처리 상태를 기록하세요.')+requestPanel()+'<section class="panel" id="outreach-plan"></section><section class="panel" id="campaigns">'+OpsChannels.campaigns(d.campaigns,campaignId,esc)+'</section><section class="panel"><div class="filters"><label>업무 상태<select id="taskfilter">'+[['open','할 일'],['done','완료'],['all','전체']].map(([k,v])=>'<option value="'+k+'" '+(filter===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label><label>제품<select id="taskprod"><option value="">전체 제품·숍</option>'+opts.map(k=>'<option value="'+esc(k)+'" '+(selectedTaskProduct===k?'selected':'')+'>'+esc(productName(k))+'</option>').join('')+'</select></label><b>'+filtered.length+'건</b></div>'+taskList(filtered)+'</section>';
  }
  function render(){
    const page=location.hash.slice(1)||'overview';if(!['overview','products','actions','main'].includes(page)){location.replace('records.html'+location.hash);return;}
    brands=BG.visibleBrands(allBrands,db,local);if(!brands.some(b=>b.id===brandId))brandId=brands[0].id;
    const job=local.requests?.[brandId];$('#refresh').textContent=W.waiting(job)?(jobLabel(job).includes('미반영')?'업데이트 확인 필요':'업데이트 이어가기'):'데이터 업데이트';$('#refresh').title='수집 요청 및 원본 반영 열기';
    $('#brand').innerHTML=brands.map(b=>'<option value="'+esc(b.id)+'" '+(b.id===brandId?'selected':'')+'>'+esc(b.name)+'</option>').join('');
    document.querySelectorAll('nav a').forEach(el=>{const yes=el.hash==='#'+(page==='main'?'overview':page);el.toggleAttribute('data-active',yes);if(yes)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});
    const d=data();updateInfo(d);$('#main').innerHTML=(broken||legacyError?'<p class="notice">일부 저장 기록을 읽지 못했습니다. 자료 관리에서 백업 상태를 확인하세요.</p>':'')+(!d.rows.length?'<div class="notice">이 브라우저에 '+esc(active().name)+' 운영 기록이 없습니다. '+btn('자료 가져오기','data')+'</div>':'')+(page==='products'?products(d):page==='actions'?board(d):overview(d));
    OpsOutreach.mount($('#outreach-plan'),brandId,active().name,d.goals,d.rows);
    filterRows();
    if(focusPanel&&page==='actions'){const panel=focusPanel;focusPanel='';jumpPanel(panel);}
    if(focusTask&&page==='actions'){
      const article=[...document.querySelectorAll('[data-task-key]')].find(el=>el.dataset.taskKey===focusTask);
      if(article){article.focus({preventScroll:true});article.scrollIntoView({block:'center'});}
      focusTask='';
    }
  }
  function go(page){if($('#dialog').open)$('#dialog').close();if(location.hash==='#'+page)render();else location.hash=page;}
  function choices(keys){return keys.map(k=>'<option value="'+k+'">'+M.fields[k][0]+'</option>').join('');}
  function editor(id,goal){
    const today=M.pacificDate(),p=id||'@shop';
    dialog(goal?'목표 설정':'실적 입력','<form id="editor"><p>'+esc(productName(p))+'</p><label>지표<select name="metric">'+choices(goal?['videos','shipped','gmv','contacted','t3','invited']:Object.keys(M.fields).filter(k=>!Object.hasOwn(M.rates,k)))+'</select></label><label>'+(goal?'목표값':'실적값')+'<input name="value" type="number" min="'+(goal?'0.01':'0')+'" step="any" required></label><div class="filters"><label>시작일<input required type="date" name="start" value="'+today.slice(0,8)+'01"></label><label>종료일<input required type="date" name="end" value="'+(goal?new Date(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7)),0)).toISOString().slice(0,10):today)+'"></label></div><label>출처 또는 합의 근거<input name="source" required maxlength="250" placeholder="예: Seller Center · Product Analytics"></label><small>금액 단위 '+esc(active().currency||'USD')+'. 비율의 분자·분모는 같은 기간과 출처명으로 입력하세요.</small><button class="button primary">저장</button></form>');
    $('#editor').onsubmit=e=>{e.preventDefault();try{const f=Object.fromEntries(new FormData(e.target)),v=Number(f.value),base={name:productName(p),product:p,start:f.start,end:f.end,source:f.source.trim(),cc:active().currency||'USD'},pack={format:'shop-ops/1',brand:active().name,rows:[]};
      if(goal){if(M.fields[f.metric][1]!=='money'&&!Number.isInteger(v))throw Error('수량 목표는 정수로 입력하세요.');pack.goals=[{...base,metric:f.metric,target:v}];}
      else {const orig=(local.books[brandId]?.rows||[]).find(r=>M.rowKey(r)===M.rowKey(base));pack.rows=[{...base,m:{...orig?.m,[f.metric]:v}}];}
      M.validate(pack);savePack(pack);$('#dialog').close();render();toast('저장했습니다.');
    }catch(err){toast(err.message);}};
  }
  function savePack(pack){persist(next=>{
    if(pack.refresh){next.requests||={};next.requests[brandId]=W.finish(next.requests[brandId],pack);}
    for(const [key,flow] of Object.entries(pack.flows||{})){let parts;try{parts=JSON.parse(key);}catch{continue;}if(!Array.isArray(parts)||parts.length!==5||!flow||typeof flow.run!=='string')continue;parts[0]=brandId;if(flow.result)W.parse(JSON.stringify(flow.result),flow.run);next.flows||={};const k=JSON.stringify(parts);next.flows[k]||=flow;}
    next.books[brandId]=M.merge(next.books[brandId],pack);for(const [key,value] of Object.entries(pack.states||{})){let parts;try{parts=JSON.parse(key);}catch{continue;}if(Array.isArray(parts)&&parts.length===5&&['대기','진행 중','확인 필요','완료'].includes(value)){parts[0]=brandId;next.states[JSON.stringify(parts)]=value;}}});}
  function dataPanel(){
    pending=null;
    function preview(pack){
      M.validate(pack);
      if(BG.brandKey(pack.brand)!==BG.brandKey(active().name))throw Error('파일 브랜드 '+pack.brand+'와 선택 브랜드가 다릅니다.');
      if(pack.refresh)W.finish(local.requests?.[brandId],pack);
      pending=pack;
      $('#review').innerHTML='<p>'+esc(pack.brand)+' · 집계 '+pack.rows.length+'행 · 목표 '+(pack.goals||[]).length+'건 · 업무 '+(pack.tasks||[]).length+'건 · 캠페인 '+(pack.campaigns||[]).length+'건</p>'+btn('이 브랜드에 반영','apply','','primary');
    }
    dialog('자료 관리','<p>운영 실적은 이 브라우저에 저장됩니다. 현재 브랜드는 <b>'+esc(active().name)+'</b>입니다.</p><form id="fileform"><label>원본 파일<input id="file" type="file" accept=".xlsx,.csv,.json"></label><small>미국 Affiliate Center의 영문 Transaction Analysis · Product List, Sample Analysis · Product List 또는 운영 자료 JSON</small><div class="filters"><label>원본 시작일<input id="from" type="date"></label><label>원본 종료일<input id="to" type="date"></label></div><button class="button primary">파일 검토</button></form><details><summary>운영 자료 JSON 붙여넣기</summary><form id="pasteform"><label>운영 자료 JSON<textarea name="pack" required rows="5"></textarea></label><button class="button">붙여넣은 자료 검토</button></form></details><div id="review" role="status"></div><div class="aux">'+btn('숍 지표 입력','metric','@shop')+btn('운영 자료 백업','backup')+'<a class="button" href="records.html?brand='+encodeURIComponent(brandId)+'&amp;edit=brand#history">브랜드·목표 ROI 설정</a><a class="button" href="records.html?brand='+encodeURIComponent(brandId)+'#history">기존 기록·입력 양식</a></div><details><summary>지표 계산 기준</summary><p>상품 CTR(요청 표기 CRT)은 상품 클릭 ÷ 상품 노출입니다. 제휴 CTR은 제휴 상품 링크 노출과 클릭을 사용합니다. 초대 수락률은 같은 초대 발송분의 수락 건수 ÷ 발송 건수입니다. 영상 업로드율은 게시 기한이 지난 수령 샘플 중 영상 게시를 완료한 비율입니다. LIVE를 포함한 이행률을 따로 표시합니다.</p></details>');
    $('#file').onchange=()=>{pending=null;$('#review').textContent='';const m=$('#file').files[0]?.name.match(/(20\d{2})(\d{2})(\d{2})[-_](20\d{2})(\d{2})(\d{2})/);if(m){$('#from').value=m.slice(1,4).join('-');$('#to').value=m.slice(4).join('-');}};
    const clearPreview=()=>{pending=null;$('#review').textContent='';};
    $('#fileform').oninput=clearPreview;
    $('#pasteform').oninput=clearPreview;
    $('#pasteform').onsubmit=e=>{e.preventDefault();clearPreview();try{
      preview(JSON.parse(new FormData(e.target).get('pack')));
    }catch(err){$('#review').textContent=err instanceof SyntaxError?'JSON 형식을 확인해 주세요.':err.message;}};
    $('#fileform').onsubmit=async e=>{e.preventDefault();try{const p=await OpsImport.read($('#file').files[0],$('#from').value,$('#to').value,active().name);
      preview(p);
    }catch(err){pending=null;$('#review').textContent=err.message;}};
  }
  document.addEventListener('click',e=>{const target=e.target.closest('[data-cmd]');if(!target)return;const cmd=target.dataset.cmd,id=target.dataset.id;
    try{
      handleFlow(cmd,id);
      if(cmd==='close')$('#dialog').close();
      if(cmd==='data')dataPanel();
      if(cmd==='decision-sales'){trendProduct='@shop';trendMetric='gmv';trendLength=7;render();jumpPanel('compare');}
      if(cmd==='decision-outreach'){focusPanel='outreach-plan';go('actions');}
      if(cmd==='group'){group=id;render();}
      if(cmd==='products'||cmd==='actions'){selectedTaskProduct='';if(cmd==='products'&&id){selected=id;query='';group='sales';}go(cmd);}
      if(cmd==='show-task'){const task=getTask(id);selectedTaskProduct=task.product;filter='all';focusTask=id;go('actions');}
      if(cmd==='product')productDetail(id,target.dataset.period);
      if(cmd==='goal'||cmd==='metric')editor(id,cmd==='goal');
      if(cmd==='apply'&&pending){savePack(pending);pending=null;$('#dialog').close();render();toast('운영 자료를 반영했습니다.');}
      if(cmd==='state'){const st=local.states[id]||'대기';persist(n=>{n.states[id]=st==='대기'?'진행 중':st==='진행 중'?'완료':'대기';});render();toast('처리 상태를 저장했습니다.');}
      if(cmd==='backup'){const book=local.books[brandId];if(!book){toast('새 운영 자료가 없습니다. 기존 기록은 기존 기록 화면에서 백업하세요.');return;}const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({...book,rows:(book.rows||[]).filter(r=>M.closed(r)&&!(book.withheld||[]).includes(M.rowKey(r))),flows:Object.fromEntries(Object.entries(local.flows||{}).filter(([k])=>JSON.parse(k)[0]===brandId)),states:Object.fromEntries(Object.entries(local.states).filter(([k])=>JSON.parse(k)[0]===brandId))},null,2)],{type:'application/json'}));a.download='shop-ops-'+active().name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
    }catch(err){toast(err.message);}
  });
  document.addEventListener('input',e=>{if(e.target.id==='campaign-search'){const q=e.target.value.trim().toLowerCase();for(const tr of document.querySelectorAll('#campaigns tbody tr'))tr.hidden=!tr.cells[0].textContent.toLowerCase().includes(q);for(const d of document.querySelectorAll('#campaigns details'))d.open=!!q;}if(e.target.id==='search'){query=e.target.value;filterRows();}});
  document.addEventListener('change',e=>{const v=e.target.value;switch(e.target.id){case 'campaign-choice':campaignId=v;break;case 'trend-product':trendProduct=v;break;case 'trend-length':trendLength=Number(v);break;case 'brand':brandId=v;trendProduct='@shop';campaignId='';selected='week';query='';selectedTaskProduct='';break;case 'period':selected=v;break;case 'taskfilter':filter=v;break;case 'taskprod':selectedTaskProduct=v;break;default:return;}render();});
  function updateFreshness(){if(!document.hidden&&!$('#dialog').open){updateInfo(data());const job=local.requests?.[brandId];if(W.waiting(job)&&jobLabel(job).includes('미반영'))$('#refresh').textContent='업데이트 확인 필요';}}
  window.addEventListener('focus',updateFreshness);
  window.setInterval(updateFreshness,60000);
  window.addEventListener('storage',e=>{if(e.key!==storageKey||!e.newValue)return;try{const fresh=JSON.parse(e.newValue);if(!fresh.books||!fresh.states)return;local=fresh;raw=e.newValue;if(!$('#dialog').open)render();}catch{toast('새 운영 자료를 읽지 못했습니다.');}});
  $('#dialog').addEventListener('close',()=>{if(!$('#dialog').open)render();});
  // Generate a request from the current selection without putting sales figures in the URL.
  function gptLink(link,value){
    link.href='https://chatgpt.com/?q='+encodeURIComponent(value);
    link.target='_blank';link.rel='noopener noreferrer';
  }
  function refreshDialog(job){
    const page=document.querySelector('main h1')?.textContent||'운영 요약';
    const request=[
      location.origin+location.pathname+location.hash+' 의 '+active().name+' 대시보드를 최신 데이터로 업데이트해줘. 현재 화면: '+page+'.',
      '이 브라우저 요청 ID: '+job.id+' / 접수: '+job.at+'. 대기 중인 같은 요청을 이어서 처리해. 다른 브랜드나 요청으로 저장하지 마.',
      '연결된 브라우저에서 같은 브랜드의 TikTok Shop Seller Center·Affiliate Center를 읽기 전용으로 확인해. 미국 서부시간 마지막 마감일까지의 숍·제품·채널 GMV, 주문, 영상, T3+, 샘플·광고를 확인할 수 있는 범위에서 검증해. 미확인·미마감 값은 넣지 마.',
      '기존 기록·목표를 유지하고 자료 관리에서 shop-ops/1 JSON을 검토·반영해. refresh에는 requestId, outcome(complete 또는 partial), checkedAt(ISO 시각), message(확인 기간·누락 지표)를 넣어. 수치 원본을 확인하지 못했다면 성공으로 처리하지 말고 사유를 알려줘. 판매 설정 변경이나 메시지 발송은 하지 마.'
    ].join('\n');
    dialog('데이터 업데이트','<p><b>'+esc(active().name)+'</b> · '+esc(jobLabel(job))+'</p><p>이 요청은 이 브라우저에 저장됐어요. 버튼을 누른 것만으로 수집을 시작하지는 않아요. GPT로 전달하거나 이미 받은 원본을 직접 반영할 수 있어요.</p><label>업데이트 요청<textarea id="gptdraft" rows="7" readonly></textarea></label><div class="aux"><a class="button primary" id="gptgo">ChatGPT에서 수집 요청</a><button class="button" id="gptcopy">요청 복사</button>'+btn('원본 파일·JSON 반영','data')+btn('요청함 보기','sync-info')+'</div><p role="status" id="gptnote"></p>');
    const box=$('#gptdraft'),link=$('#gptgo');
    box.value=request;gptLink(link,request);
    $('#gptcopy').onclick=async()=>{try{await navigator.clipboard.writeText(box.value);$('#gptnote').textContent='복사했습니다. 현재 GPT 채팅에 붙여넣을 수 있어요.';}catch{box.select();$('#gptnote').textContent='선택된 내용을 직접 복사하세요.';}};
  }
  window.addEventListener('hashchange',render);render();
})();
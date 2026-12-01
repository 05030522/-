(() => {
  'use strict';
  const M=ShopOps,$=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const storageKey='brand-growth:ops-desk:1';
  let db={brands:[],records:[]},local={books:{},states:{}},raw=null,broken=false,legacyError=false;
  try{const old=localStorage.getItem('brand-growth-hub:v1');if(old)db=BGStorage.decode(old);}catch{legacyError=true;}
  try{raw=localStorage.getItem(storageKey);if(raw)local=JSON.parse(raw);if(!local.books||!local.states)throw Error();}catch{broken=true;}
  const brands=db.brands?.length?db.brands:[{id:'bblab',name:'BB LAB',currency:'USD'}];
  let brandId=brands[0].id,selected='latest',group='sales',query='',filter='open',selectedTaskProduct='',pending=null;
  const legacyCache=new Map();
  const W=OpsWorkflow;
  let trendProduct='@shop',trendMetric='gmv',trendLength=7,campaignId='',draftResult=null;
  function charts(d){
    const names=available();if(trendProduct!=='@shop'&&!names.includes(trendProduct))trendProduct='@shop';
    return '<section class="panel" id="compare">'+OpsTrends.html({rows:d.rows,products:names,product:trendProduct,choice:trendMetric,length:trendLength,esc,name:productName})+'</section><section class="panel" id="channel-mix">'+OpsChannels.channelHtml(d.rows,trendProduct,trendLength,esc)+'</section>';
  }
  function requestPanel(){
    const jobs=Object.entries(local.requests||{}).filter(([id])=>brands.some(b=>b.id===id));
    return '<section class="panel"><div class="sectionhead"><h2>GPT 업데이트 요청함</h2></div><p class="muted">GPT가 매시간 이 Chrome 프로필의 대기 요청을 확인합니다. 수집에는 해당 브랜드의 틱톡샵 로그인이 필요합니다.</p>'+(!jobs.length?'<p>대기 중인 요청이 없습니다.</p>':jobs.map(([bid,j])=>'<article class="job"><b>'+esc(brands.find(b=>b.id===bid).name)+' · '+esc(j.status)+'</b><small>요청 ID '+esc(j.id)+' · 접수 '+esc(W.when(j.at))+' KST</small>'+(j.checkedAt?'<small>확인 '+esc(W.when(j.checkedAt))+' KST</small>':'')+(j.message?'<p>'+esc(j.message)+'</p>':'')+(W.waiting(j)?(j.status==='대기'?btn('수집 시작','job-start',bid):'')+btn('확인 필요','job-block',bid):'')+'</article>').join(''))+'</section>';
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
    dialog(t.title,'<p>'+esc(productName(t.product))+' · '+esc(date(t))+'</p>'+outcome+'<h3>1. 업무 프롬프트</h3><p>아래 내용을 복사해 GPT에 전달하세요. 결과의 실행 ID로 이 업무에 연결합니다.</p><textarea id="taskprompt" rows="7" readonly></textarea><div class="aux">'+btn('프롬프트 복사','copy-prompt')+'<a class="button" href="https://chatgpt.com/" target="_blank" rel="noopener">GPT 열기</a></div>'+(r?'':'<h3>2. GPT 결과 전달</h3><p>GPT 답변 마지막의 JSON을 아래에 붙여넣고 검토하세요.</p><textarea id="taskresult" rows="6" placeholder="GPT 결과 JSON"></textarea><div class="aux">'+btn('결과 검토','review-result',id)+'</div><div id="result-preview" aria-live="polite"></div>'));$('#taskprompt').value=ask;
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
    if(cmd==='refresh'){if(W.waiting(local.requests?.[brandId])){go('actions');return;}persist(n=>{n.requests||={};n.requests[brandId]=W.begin(n.requests[brandId]);});render();toast('GPT 업데이트를 요청했습니다. 실행 보드에서 진행 상태를 확인하세요.');}
    if(cmd==='job-start'){persist(n=>{const j=n.requests[id];if(j.status==='대기')j.status='수집 중';});render();}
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
  function data(){
    if(!legacyCache.has(brandId))legacyCache.set(brandId,M.legacy(db,brandId));
    const old=legacyCache.get(brandId),book=local.books[brandId]||{};
    const cutoff=M.pacificDate(),withheld=new Set(book.withheld||[]);const rows=[...(book.rows||[]),...old.rows].filter(r=>M.closed(r,cutoff)&&!withheld.has(M.rowKey(r)));
    return {rows,goals:M.unique([...old.goals,...(book.goals||[])],M.goalKey),tasks:book.tasks||[],campaigns:book.campaigns||[]};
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
  function dialog(name,html){$('#dialogtitle').textContent=name;$('#dialogbody').innerHTML=html;if(!$('#dialog').open)$('#dialog').showModal();}
  function source(r){return r?'<span class="source" title="'+esc(r.source)+'">'+esc(date(r))+' · '+esc(r.source)+'</span>':'';}
  function heading(name,sub,side=''){return '<div class="pagehead"><div><h1>'+name+'</h1><p>'+esc(sub)+'</p></div>'+side+'</div>';}
  function card(label,r,k,detail=''){if(!r)return '';return '<article class="kpi"><span>'+label+'</span><strong>'+display(r,k)+'</strong><small>'+esc(small(r))+(r?.provisional?' · 잠정':'')+'</small>'+detail+'</article>';}
  function goalItem(g,rows){
    const a=M.actual(rows,g),v=M.val(a,g.metric),ratio=v===null?null:100*v/g.target;
    const status=ratio===null?'실적 대기':a.provisional?'잠정':ratio>=100?'달성':a.end===g.end?'미달':'집계 중';
    const gap=v===null?'':ratio>=100?M.fmt(g.metric,v-g.target,g.cc)+' 초과':M.fmt(g.metric,g.target-v,g.cc)+' 남음';
    return '<div class="goal"><div class="line"><b>'+esc(productName(g.product))+' · '+M.fields[g.metric][0]+'</b>'+badge(status,ratio>=100?'green':'')+'</div><div class="line"><span>'+display(a,g.metric)+' / '+M.fmt(g.metric,g.target,g.cc)+'</span><strong>'+(ratio===null?'—':ratio.toFixed(1)+'%')+'</strong></div><progress max="100" value="'+Math.min(100,Math.max(0,ratio||0))+'"></progress><small>'+esc(gap)+' · 목표 '+esc(date(g))+(a?' · 실적 '+esc(a.end):'')+'</small></div>';
  }
  function goalsFor(id){
    const goals=data().goals.filter(g=>g.product===id);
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
  function taskList(tasks,short=false){
    if(!tasks.length)return '<div class="empty">이 조건의 업무가 없습니다.</div>';
    return tasks.map(t=>{
      const st=taskStatus(t),link=linkFor(t);
      return '<article class="task"><div class="taskbody"><div class="taskmeta">'+badge(st,st==='완료'?'green':'')+'<span>'+esc(productName(t.product))+' · '+esc(small(t))+'</span></div><h3>'+esc(t.title)+'</h3><p>'+esc(t.evidence)+'</p>'+(short?'':'<div class="next"><b>할 일</b> '+esc(t.next)+'<br><b>확인 지표</b> '+esc(t.verify)+'</div><details><summary>판단 근거</summary><p>'+esc(date(t))+' · '+esc(t.source||'운영 기록')+'</p></details>')+'</div><div class="tasktools">'+(short?btn('업무 보기','show-task',t.product):'<a class="button" href="'+link[1]+'" target="_blank" rel="noopener noreferrer">'+link[0]+' 열기</a>'+btn(st==='대기'?'시작':local.flows?.[taskId(t)]?.result?'결과 보기':'프롬프트·결과','work',taskId(t),'primary'))+'</div></article>';
    }).join('');
  }
  function overview(d){
    const shop=d.rows.filter(r=>r.product==='@shop'),w=M.find(shop,'gmv',r=>M.isWeek(r)&&!r.provisional)||M.find(shop,'gmv',M.isWeek),prev=M.previous(shop,w,'gmv'),month=M.find(shop,'gmv',M.fullMonth),r30=M.find(shop,'gmv',M.is30),vid=M.find(shop,'videos',M.isMonth);
    const delta=prev?w.m.gmv-prev.m.gmv:null,growth=prev?.m.gmv?delta/prev.m.gmv*100:null;
    const gs=goalsFor('@shop').filter(g=>M.actual(d.rows,g));const latest=gs[0]?.end.slice(0,7);const g=gs.filter(x=>x.end.startsWith(latest)).slice(0,3);
    const outreach=M.find(shop,'invited',M.isWeek);
    const list=opportunities(d).filter(t=>taskStatus(t)!=='완료');
    const topperiod=defaultPeriod(d.rows),periodRows=d.rows.filter(r=>r.product!=='@shop'&&M.stamp(r)===topperiod);
    const top=groupRows(periodRows).map(x=>({id:x.id,r:M.find(x.rows,'gmv')})).filter(x=>x.r).sort((a,b)=>b.r.m.gmv-a.r.m.gmv).slice(0,5);
    return heading('운영 요약',active().name+' · 미국 현지 마감일 기준 · 지표별 원본 기간 표시',btn('캠페인 일정·성과','calendar'))+
    '<div class="kpis"><article class="hero"><span>주간 GMV</span><strong>'+display(w,'gmv')+'</strong><small>'+esc(date(w))+'</small>'+(delta===null?'':'<div class="delta">'+(delta>=0?'+':'−')+M.fmt('gmv',Math.abs(delta),w.cc)+(growth===null?'':' ('+(growth>=0?'+':'')+growth.toFixed(1)+'%)')+' · 전주 대비</div>')+'</article>'+card('최근 30일 GMV',r30,'gmv')+card(month?.end===month?.start?.slice(0,7)+'-'+new Date(Date.UTC(Number(month?.start?.slice(0,4)),Number(month?.start?.slice(5,7)),0)).getUTCDate()?'마감월 GMV':'월 누적 GMV',month,'gmv')+card('월 게시 영상',vid,'videos')+'</div>'+
    charts(d)+'<div class="split"><section class="panel"><div class="sectionhead"><h2>제품 매출 순위</h2>'+btn('전체 제품','products')+'</div><small>'+esc(top[0]?date(top[0].r)+' · 조회된 제품':'제품별 GMV 자료 필요')+'</small><div class="rank">'+(top.length?top.map((x,i)=>'<button class="rankrow" data-cmd="product" data-id="'+esc(x.id)+'"><span class="rankno">'+(i+1)+'</span><span class="rankname">'+esc(productName(x.id))+'<i style="width:'+Math.max(0,Math.min(100,top[0].r.m.gmv?100*x.r.m.gmv/top[0].r.m.gmv:0))+'%"></i></span><b>'+display(x.r,'gmv')+'</b></button>').join(''):'<p class="empty">제품 실적 파일을 가져오면 매출 순위를 볼 수 있습니다.</p>')+'</div></section>'+
    '<section class="panel"><div class="sectionhead"><h2>목표 진행률</h2>'+btn('목표 설정','goal','@shop')+'</div>'+(g.length?g.map(x=>goalItem(x,d.rows)).join(''):'<p class="empty">확정된 목표와 기간을 입력하세요.</p>')+'</section></div>'+
    '<section class="panel"><div class="sectionhead"><h2>주간 크리에이터 초대</h2><small>'+esc(date(outreach))+'</small></div>'+mini(shop.filter(r=>outreach&&r.start===outreach.start&&r.end===outreach.end),['contacted','invited','acceptRate','requested','received','selling'])+'</section>'+
    '<section class="panel"><div class="sectionhead"><h2>샘플 발송과 콘텐츠 이행</h2></div>'+supplySummary(shop)+'</section>'+
    '<section class="panel"><div class="sectionhead"><h2>먼저 처리할 업무</h2>'+btn('실행 보드','actions')+'</div>'+taskList(list.slice(0,3),true)+'</section>'+
    '<details class="panel"><summary>요약 지표 출처</summary>'+[w,r30,month,vid,outreach].filter(Boolean).map(r=>'<p>'+source(r)+'</p>').join('')+'</details>';
  }
  function supplySummary(shop){const keys=['shipped','delivered','fulfillmentRate','uploadRate'];return '<div class="minigrid">'+keys.filter(k=>M.find(shop,k)).map(k=>{const r=M.find(shop,k);return '<div><small>'+M.fields[k][0]+'</small><b>'+display(r,k)+'</b><small>'+esc(small(r))+'</small></div>';}).join('')+'</div><small>콘텐츠 이행 집계에는 영상과 LIVE가 포함됩니다.</small>';}
  function groupRows(rows){const m=new Map();for(const r of rows){if(!m.has(r.product))m.set(r.product,[]);m.get(r.product).push(r);}return [...m].map(([id,rows])=>({id,rows}));}
  function defaultPeriod(rows){
    const r=rows.filter(r=>r.product!=='@shop'&&M.val(r,'gmv')!==null&&M.is30(r)).sort(M.recent)[0]||rows.filter(r=>r.product!=='@shop'&&M.days(r.start,r.end)>1).sort(M.recent)[0]||rows.find(r=>r.product!=='@shop');return r?M.stamp(r):'';
  }
  function mini(rows,keys){return '<div class="minigrid">'+keys.filter(k=>M.find(rows,k)).map(k=>{const r=M.find(rows,k);return '<div><small>'+M.fields[k][0]+'</small><b>'+display(r,k)+'</b></div>';}).join('')+'</div>';}
  const groups={sales:['gmv','affGmv','eligibleGmv','items','videos'],supply:['produced','videos','soldVideos','shipped','uploadRate','sentInvites','acceptRate'],traffic:['impressions','clicks','ctr','affImpressions','affCtr','ctor']};
  function products(d){
    const rows=d.rows.filter(r=>r.product!=='@shop');
    const periods=M.unique(rows.slice().sort(M.recent),M.stamp);
    if(selected!=='latest'&&!periods.some(r=>M.stamp(r)===selected))selected='latest';
    const scoped=selected==='latest'?rows:rows.filter(r=>M.stamp(r)===selected),keys=groups[group].filter(k=>scoped.some(r=>M.val(r,k)!==null));
    let entries=groupRows(scoped).filter(x=>keys.some(k=>M.find(x.rows,k))).sort((a,b)=>(M.find(b.rows,'gmv')?.m.gmv??M.find(b.rows,'affGmv')?.m.affGmv??-1)-(M.find(a.rows,'gmv')?.m.gmv??M.find(a.rows,'affGmv')?.m.affGmv??-1));
    const opts='<option value="latest" '+(selected==='latest'?'selected':'')+'>지표별 최근값 · 날짜 개별 표시</option>'+periods.map(r=>'<option value="'+M.stamp(r)+'" '+(M.stamp(r)===selected?'selected':'')+'>'+esc(date(r))+' · '+M.days(r.start,r.end)+'일</option>').join('');
    const tab=(k,l)=>'<button class="'+(group===k?'picked':'')+'" data-cmd="group" data-id="'+k+'" aria-pressed="'+(group===k)+'">'+l+'</button>';
    return heading('제품 성과','같은 기간의 제품을 비교하고, 제품명을 눌러 목표와 후속 업무를 확인하세요.')+'<section class="panel"><div class="filters"><label>조회 기간<select id="period">'+opts+'</select></label><label>제품 검색<input id="search" placeholder="제품명 또는 ID" value="'+esc(query)+'"></label></div><div class="seg">'+tab('sales','매출·영상')+tab('supply','샘플·초대')+tab('traffic','노출·클릭')+'</div><div class="tablebox"><table><thead><tr><th>제품</th>'+keys.map(k=>'<th>'+M.fields[k][0]+'</th>').join('')+'</tr></thead><tbody>'+entries.map(x=>'<tr data-search="'+esc((productName(x.id)+' '+x.id).toLowerCase())+'"><td><button class="name" data-cmd="product" data-id="'+esc(x.id)+'">'+esc(productName(x.id))+'</button></td>'+keys.map(k=>{const r=M.find(x.rows,k);return '<td title="'+esc(r?.source||'')+'">'+(r?display(r,k):'')+(r&&selected==='latest'?'<small class="celldate">'+esc(small(r))+'</small>':'')+'</td>';}).join('')+'</tr>').join('')+'</tbody></table></div><p class="muted" id="count"></p><small>마감된 원본에서 확인한 값만 표시합니다. 제휴 매출은 상품 GMV에 포함될 수 있습니다.</small></section>'+charts(d);
  }
  function filterRows(){let n=0;for(const tr of document.querySelectorAll('tr[data-search]')){tr.hidden=!tr.dataset.search.includes(query.trim().toLowerCase());if(!tr.hidden)n++;}if($('#count'))$('#count').textContent=n?'표시된 제품 '+n+'개':'조건에 맞는 제품이 없습니다.';}
  function productDetail(id){
    const d=data(),rows=d.rows.filter(r=>r.product===id),gs=goalsFor(id),ts=opportunities(d).filter(t=>t.product===id);
    const keys=['gmv','affGmv','eligibleGmv','affItems','produced','videos','shipped','uploadRate','sentInvites','sampleRequests','acceptRate','impressions','ctr','affImpressions','affCtr','ctor'];
    const tr=keys.filter(k=>M.find(rows,k)).map(k=>{const r=M.find(rows,k);return '<tr><th>'+M.fields[k][0]+'</th><td>'+display(r,k)+'</td><td>'+(r?source(r):'기간·출처 미확인')+'</td></tr>';}).join('');
    const rlist=rows.filter(r=>M.stamp(r)===selected);
    dialog(productName(id),btn('이 제품 증감·채널 보기','trend-product-detail',id)+'<p class="muted">제품 '+esc(id)+'</p>'+(rlist.length?'<h3>선택 기간 · '+esc(date(rlist[0]))+'</h3>'+mini(rlist,['gmv','affGmv','videos','shipped']):'')+'<div class="sectionhead"><h3>제품 목표</h3>'+btn('목표 설정','goal',id)+'</div>'+(gs.length?gs.slice(0,4).map(g=>goalItem(g,rows)).join(''):'<p class="muted">등록된 제품 목표가 없습니다.</p>')+'<h3>제품별 다음 업무</h3>'+(ts.length?taskList(ts.slice(0,2),true):'<p class="muted">등록된 후속 업무가 없습니다.</p>')+'<h3>지표별 최근 확인값</h3><div class="tablebox"><table class="details"><thead><tr><th>지표</th><th>실적</th><th>기간 · 출처</th></tr></thead><tbody>'+tr+'</tbody></table></div>'+btn('지표 입력','metric',id));
  }
  function board(d){
    const tasks=opportunities(d),opts=M.unique(tasks.map(t=>t.product),x=>x);
    const filtered=tasks.filter(t=>(!selectedTaskProduct||selectedTaskProduct===t.product)&&(filter==='all'||(filter==='done'?taskStatus(t)==='완료':taskStatus(t)!=='완료')));
    return heading('실행 보드','근거를 확인한 뒤 담당 화면으로 이동하고 처리 상태를 기록하세요.')+requestPanel()+'<section class="panel" id="campaigns">'+OpsChannels.campaigns(d.campaigns,campaignId,esc)+'</section><section class="panel"><div class="filters"><label>업무 상태<select id="taskfilter">'+[['open','할 일'],['done','완료'],['all','전체']].map(([k,v])=>'<option value="'+k+'" '+(filter===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label><label>제품<select id="taskprod"><option value="">전체 제품·숍</option>'+opts.map(k=>'<option value="'+esc(k)+'" '+(selectedTaskProduct===k?'selected':'')+'>'+esc(productName(k))+'</option>').join('')+'</select></label><b>'+filtered.length+'건</b></div>'+taskList(filtered)+'</section>';
  }
  function render(){
    const page=location.hash.slice(1)||'overview';if(!['overview','products','actions','main'].includes(page)){location.replace('records.html'+location.hash);return;}
    const job=local.requests?.[brandId];$('#refresh').textContent=W.waiting(job)?'업데이트 '+job.status:'데이터 업데이트';$('#refresh').title='버튼 한 번으로 GPT 수집 요청 · 매시간 확인';
    $('#brand').innerHTML=brands.map(b=>'<option value="'+esc(b.id)+'" '+(b.id===brandId?'selected':'')+'>'+esc(b.name)+'</option>').join('');
    document.querySelectorAll('nav a').forEach(el=>{const yes=el.hash==='#'+(page==='main'?'overview':page);el.toggleAttribute('data-active',yes);if(yes)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});
    const d=data();$('#main').innerHTML=(broken||legacyError?'<p class="notice">일부 저장 기록을 읽지 못했습니다. 자료 관리에서 백업 상태를 확인하세요.</p>':'')+(!d.rows.length?'<div class="notice">이 브라우저에 '+esc(active().name)+' 운영 기록이 없습니다. '+btn('자료 가져오기','data')+'</div>':'')+(page==='products'?products(d):page==='actions'?board(d):overview(d));
    filterRows();
  }
  function go(page){if($('#dialog').open)$('#dialog').close();if(location.hash==='#'+page)render();else location.hash=page;}
  function choices(keys){return keys.map(k=>'<option value="'+k+'">'+M.fields[k][0]+'</option>').join('');}
  function editor(id,goal){
    const today=new Date().toLocaleDateString('sv-SE'),p=id||'@shop';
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
    dialog('자료 관리','<p>운영 실적은 이 브라우저에 저장됩니다. 현재 브랜드는 <b>'+esc(active().name)+'</b>입니다.</p><form id="fileform"><label>원본 파일<input id="file" type="file" accept=".xlsx,.csv,.json"></label><small>미국 Affiliate Center의 영문 Transaction Analysis · Product List, Sample Analysis · Product List 또는 운영 자료 JSON</small><div class="filters"><label>원본 시작일<input id="from" type="date"></label><label>원본 종료일<input id="to" type="date"></label></div><button class="button primary">파일 검토</button></form><div id="review" role="status"></div><div class="aux">'+btn('숍 지표 입력','metric','@shop')+btn('운영 자료 백업','backup')+'<a class="button" href="records.html#history">기존 기록·입력 양식</a></div><details><summary>지표 계산 기준</summary><p>상품 CTR(요청 표기 CRT)은 상품 클릭 ÷ 상품 노출입니다. 제휴 CTR은 제휴 상품 링크 노출과 클릭을 사용합니다. 초대 수락률은 같은 초대 발송분의 수락 건수 ÷ 발송 건수입니다. 영상 업로드율은 게시 기한이 지난 수령 샘플 중 영상 게시를 완료한 비율입니다. LIVE를 포함한 이행률을 따로 표시합니다.</p></details>');
    $('#file').onchange=()=>{pending=null;$('#review').textContent='';const m=$('#file').files[0]?.name.match(/(20\d{2})(\d{2})(\d{2})[-_](20\d{2})(\d{2})(\d{2})/);if(m){$('#from').value=m.slice(1,4).join('-');$('#to').value=m.slice(4).join('-');}};
    $('#fileform').oninput=()=>{pending=null;$('#review').textContent='';};
    $('#fileform').onsubmit=async e=>{e.preventDefault();try{const p=await OpsImport.read($('#file').files[0],$('#from').value,$('#to').value,active().name);
      if(p.brand.trim().toLowerCase()!==active().name.trim().toLowerCase())throw Error('파일 브랜드 '+p.brand+'와 선택 브랜드가 다릅니다.');
      pending=p;$('#review').innerHTML='<p>'+esc(p.brand)+' · 집계 '+p.rows.length+'행 · 목표 '+(p.goals||[]).length+'건 · 업무 '+(p.tasks||[]).length+'건 · 캠페인 '+(p.campaigns||[]).length+'건</p>'+btn('이 브랜드에 반영','apply','','primary');
    }catch(err){pending=null;$('#review').textContent=err.message;}};
  }
  document.addEventListener('click',e=>{const target=e.target.closest('[data-cmd]');if(!target)return;const cmd=target.dataset.cmd,id=target.dataset.id;
    try{
      handleFlow(cmd,id);
      if(cmd==='close')$('#dialog').close();
      if(cmd==='data')dataPanel();
      if(cmd==='group'){group=id;render();}
      if(cmd==='products'||cmd==='actions'){selectedTaskProduct='';go(cmd);}
      if(cmd==='show-task'){selectedTaskProduct=id;filter='all';go('actions');}
      if(cmd==='product')productDetail(id);
      if(cmd==='goal'||cmd==='metric')editor(id,cmd==='goal');
      if(cmd==='apply'&&pending){savePack(pending);pending=null;$('#dialog').close();render();toast('운영 자료를 반영했습니다.');}
      if(cmd==='state'){const st=local.states[id]||'대기';persist(n=>{n.states[id]=st==='대기'?'진행 중':st==='진행 중'?'완료':'대기';});render();toast('처리 상태를 저장했습니다.');}
      if(cmd==='backup'){const book=local.books[brandId];if(!book){toast('새 운영 자료가 없습니다. 기존 기록은 기존 기록 화면에서 백업하세요.');return;}const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({...book,rows:(book.rows||[]).filter(r=>M.closed(r)&&!(book.withheld||[]).includes(M.rowKey(r))),flows:Object.fromEntries(Object.entries(local.flows||{}).filter(([k])=>JSON.parse(k)[0]===brandId)),states:Object.fromEntries(Object.entries(local.states).filter(([k])=>JSON.parse(k)[0]===brandId))},null,2)],{type:'application/json'}));a.download='shop-ops-'+active().name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
    }catch(err){toast(err.message);}
  });
  document.addEventListener('input',e=>{if(e.target.id==='campaign-search'){const q=e.target.value.trim().toLowerCase();for(const tr of document.querySelectorAll('#campaigns tbody tr'))tr.hidden=!tr.cells[0].textContent.toLowerCase().includes(q);for(const d of document.querySelectorAll('#campaigns details'))d.open=!!q;}if(e.target.id==='search'){query=e.target.value;filterRows();}});
  document.addEventListener('change',e=>{const v=e.target.value;switch(e.target.id){case 'campaign-choice':campaignId=v;break;case 'trend-product':trendProduct=v;break;case 'trend-length':trendLength=Number(v);break;case 'brand':brandId=v;trendProduct='@shop';campaignId='';selected='latest';query='';selectedTaskProduct='';break;case 'period':selected=v;break;case 'taskfilter':filter=v;break;case 'taskprod':selectedTaskProduct=v;break;default:return;}render();});
  window.addEventListener('storage',e=>{if(e.key!==storageKey||!e.newValue)return;try{const fresh=JSON.parse(e.newValue);if(!fresh.books||!fresh.states)return;local=fresh;raw=e.newValue;if(!$('#dialog').open)render();}catch{toast('새 운영 자료를 읽지 못했습니다.');}});
  $('#dialog').addEventListener('close',render);
  window.addEventListener('hashchange',render);render();
})();
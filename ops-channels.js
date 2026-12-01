(() => {
  'use strict';
  const M=ShopOps,keys=['sellerLive','sellerVideo','creatorLive','creatorVideo','productCard'],colors=['#326eae','#74b7de','#3b8572','#edac52','#9476af','#aab2b4'];
  const names=['판매자 LIVE','판매자 영상','제휴 LIVE','제휴 영상','판매자 상품 카드','기타·미배분'];
  const channelKeys=r=>Number.isFinite(r?.m.allProductCard)?[...keys.slice(0,4),'allProductCard']:keys;
  function mix(r){
    if(!r||!channelKeys(r).every(k=>Number.isFinite(r.m[k]))||!(r.m.gmv>0))return null;
    const values=channelKeys(r).map(k=>r.m[k]),rest=Math.round(100*(r.m.gmv-values.reduce((a,b)=>a+b,0)))/100;
    if(rest<-.05)return null;
    return [...values,Math.max(0,rest)].map(v=>({value:v,share:100*v/r.m.gmv}));
  }
  function channelHtml(rows,id,len,esc){
    const choices=rows.filter(r=>r.product===id&&M.days(r.start,r.end)===len&&channelKeys(r).every(k=>Number.isFinite(r.m[k]))).sort(M.recent);
    const r=choices.find(row=>mix(row)),p=M.previous(choices.filter(row=>channelKeys(row).at(-1)===channelKeys(r).at(-1)),r,'gmv'),s=mix(r),before=mix(p);
    let out='<div class="sectionhead"><h2>판매 채널별 GMV 비중</h2></div>';
    if(!s)return '';
    const labels=Number.isFinite(r.m.allProductCard)?[...names.slice(0,4),'전체 상품 카드','기타·미배분']:names;
    let pos=0;const stops=s.map((x,i)=>{const last=pos;pos+=x.share;return colors[i]+' '+last+'% '+pos+'%';});
    const money=v=>M.fmt('gmv',v,r.cc),tag=x=>M.when(x.start,x.end)+(x.provisional?' · 잠정':'');
    out+='<p class="muted">'+esc(tag(r))+' · '+esc(r.product==='@shop'?M.gmvScope(r):r.name)+(p?' / 직전 '+esc(tag(p)):' / 직전 기간 자료 필요')+'</p><div class="mix"><div class="ring" role="img" aria-label="판매 채널 비중. 오른쪽 표에서 각 수치를 확인하세요." style="background:conic-gradient('+stops.join(',')+')"><div><small>귀속 기준 GMV</small><b>'+money(r.m.gmv)+'</b></div></div><div class="tablebox"><table><thead><tr><th>판매 채널</th><th>매출</th><th>현재</th><th>직전</th><th>변화</th></tr></thead><tbody>'+s.map((x,i)=>{const d=before?x.share-before[i].share:null;return '<tr><th><i class="swatch" style="background:'+colors[i]+'"></i>'+labels[i]+'</th><td>'+money(x.value)+'</td><td>'+x.share.toFixed(1)+'%</td><td>'+(before?before[i].share.toFixed(1)+'%':'—')+'</td><td>'+(d===null?'—':(d>0?'+':'')+d.toFixed(1)+'%p')+'</td></tr>';}).join('')+'</tbody></table></div></div>';
    const child=['paidVideo','targetVideo','openVideo'];const classified=r.videoSplitExclusive===true&&child.every(k=>Number.isFinite(r.m[k]))&&Math.abs(child.reduce((v,k)=>v+r.m[k],0)-r.m.creatorVideo)<.02;
    return out+'<details><summary>제휴 영상의 유료·타겟·오픈 구분과 출처</summary><p>'+esc(r.source)+'</p><p>'+(classified?child.map(k=>M.fields[k][0]+' '+money(r.m[k])).join(' · '):'광고 집행과 타겟·오픈 초대는 겹칠 수 있습니다. 영상 또는 주문별로 중복을 해소한 귀속 자료가 필요합니다.')+'</p></details>';
  }
  function validateCampaigns(a){
    if(!Array.isArray(a)||a.length>600)throw Error('캠페인 목록 형식을 확인하세요.');
    for(const c of a){
      if(!c||typeof c.id!=='string'||!c.id||typeof c.title!=='string'||!c.title||!Array.isArray(c.prices)||!Array.isArray(c.performance))throw Error('캠페인 ID·이름·가격·성과 목록을 확인하세요.');
      if(![c.start,c.end].every(d=>d==null||(typeof d==='string'&&/(Z|[+-]\d\d:\d\d)$/.test(d)&&Number.isFinite(Date.parse(d))))||(c.start&&c.end&&Date.parse(c.start)>Date.parse(c.end)))throw Error('캠페인 원본 시각과 시간대를 확인하세요.');
      if([...c.prices,...c.performance].some(x=>!x||typeof x.label!=='string'||typeof x.value!=='string'||typeof x.source!=='string'))throw Error('캠페인 가격과 성과의 항목·값·출처를 확인하세요.');
    }
  }
  const dateAt=(v,z)=>new Intl.DateTimeFormat('sv-SE',{timeZone:z,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(v));
  const tz=(v,z)=>!v?'확인 필요':new Intl.DateTimeFormat(z==='Asia/Seoul'?'ko-KR':'en-US',{timeZone:z,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZoneName:'short'}).format(new Date(v));
  function campaigns(list,id,esc){
    let head='<div class="sectionhead"><h2>캠페인 캘린더</h2></div>';
    if(!list?.length)return head+'<p class="empty">캠페인 일정을 가져오면 지역별 시간과 가격·성과를 확인할 수 있습니다.</p>';
    const ordered=[...list].sort((a,b)=>String(a.start).localeCompare(String(b.start)));
    const c=ordered.find(x=>x.id===id)||ordered.find(x=>x.start&&Date.parse(x.start)<=Date.now()&&Date.parse(x.end)>=Date.now())||ordered.find(x=>Date.parse(x.start)>Date.now())||ordered.at(-1);
    const entries=(a,empty)=>a.length?'<div class="tablebox"><table><thead><tr><th>제품·구성 / 구분</th><th>값</th><th>확인 근거</th></tr></thead><tbody>'+a.map(x=>'<tr><th>'+esc(x.label)+'</th><td>'+esc(x.value)+'</td><td>'+esc(x.source)+'</td></tr>').join('')+'</tbody></table></div>':'<p class="muted">'+empty+'</p>';
    return head+'<label>행사 선택<select id="campaign-choice">'+ordered.map(x=>'<option value="'+esc(x.id)+'" '+(x===c?'selected':'')+'>'+esc(x.title)+'</option>').join('')+'</select></label>'+(c.dateOnly?'<p><b>원본 행사 날짜</b> '+esc(dateAt(c.start,'Etc/GMT+8'))+' ~ '+esc(dateAt(c.end,'Etc/GMT+8'))+'</p>':'<div class="caldates"><div><small>미국 태평양 · 서머타임 자동 적용</small><b>'+esc(tz(c.start,'America/Los_Angeles'))+' ~ '+esc(tz(c.end,'America/Los_Angeles'))+'</b></div><div><small>한국 시간</small><b>'+esc(tz(c.start,'Asia/Seoul'))+' ~ '+esc(tz(c.end,'Asia/Seoul'))+'</b></div></div>')+'<p class="muted">'+esc(c.zoneNote||'원본 시각 확인 필요')+'</p>'+(c.tier?'<p>'+esc(c.tier)+'</p>':'')+'<label>제품명·ID로 가격과 실적 찾기<input id="campaign-search" placeholder="제품명 또는 ID"></label>'+(c.performance[0]?.label.includes('캠페인 전체')?'<p class="notice"><b>'+esc(c.performance[0].value)+'</b><br><small>'+esc(c.performance[0].source)+'</small></p>':'')+(c.prices.length?'<details><summary>캠페인 가격 · '+c.prices.length+'개 항목</summary>'+entries(c.prices,'이 행사의 제품·SKU별 가격 자료가 필요합니다.')+'</details>':'')+(c.performance.length?'<details><summary>캠페인 실적 · '+c.performance.length+'개 항목</summary>'+entries(c.performance,Date.parse(c.start)>Date.now()?'행사 시작 전입니다.':'이 행사의 귀속 실적 보고서가 필요합니다.')+'</details>':'')+(/^https:\/\/app\.notion\.com\//.test(c.url||'')?'<p><a target="_blank" rel="noopener" href="'+esc(c.url)+'">노션 행사 원문 열기</a></p>':'');
  }
  globalThis.OpsChannels={mix,channelHtml,validateCampaigns,campaigns,tz};
})();
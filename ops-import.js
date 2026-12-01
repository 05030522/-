/* Read aggregate TikTok product list reports locally. Only known aggregate columns are retained. */
(() => {
  'use strict';
  const headers={
    'Creator-attributed GMV':'affGmv','Creator-attributed items sold':'affItems','Attributed orders':'affOrders','Videos':'videos','Videos with sales':'soldVideos','Samples shipped':'shipped','Product impressions':'affImpressions','Product clicks':'affClicks'
  };
  function csv(text){
    const out=[];let row=[],cell='',quoted=false;
    for(let i=0;i<text.length;i++){
      const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}
      else if(c===','&&!quoted){row.push(cell);cell='';}
      else if(c==='\n'&&!quoted){row.push(cell.replace(/\r$/,''));out.push(row);row=[];cell='';}else cell+=c;
    }
    if(quoted)throw Error('CSV 따옴표 형식을 확인해 주세요.');
    if(cell||row.length){row.push(cell.replace(/\r$/,''));out.push(row);}return out;
  }
  async function sheet(file){
    const bytes=new Uint8Array(await file.arrayBuffer()),v=new DataView(bytes.buffer);
    let end=bytes.length-22;while(end>=Math.max(0,bytes.length-65557)&&v.getUint32(end,true)!==0x06054b50)end--;
    if(end<0||v.getUint32(end,true)!==0x06054b50)throw Error('Excel 압축 형식을 읽을 수 없습니다.');
    let at=v.getUint32(end+16,true);const files=new Map(),dec=new TextDecoder();
    for(let i=0;i<v.getUint16(end+10,true);i++){
      if(v.getUint32(at,true)!==0x02014b50)throw Error('손상된 Excel 파일입니다.');
      const len=v.getUint16(at+28,true),name=dec.decode(bytes.slice(at+46,at+46+len));
      if(['xl/sharedStrings.xml','xl/worksheets/sheet1.xml'].includes(name))files.set(name,{method:v.getUint16(at+10,true),size:v.getUint32(at+20,true),raw:v.getUint32(at+24,true),pos:v.getUint32(at+42,true)});
      at+=46+len+v.getUint16(at+30,true)+v.getUint16(at+32,true);
    }
    async function xml(path){
      const e=files.get(path);if(!e)return null;if(e.raw>24000000||![0,8].includes(e.method))throw Error('보고서가 크거나 지원하지 않는 압축 형식입니다.');
      const pos=e.pos+30+v.getUint16(e.pos+26,true)+v.getUint16(e.pos+28,true),blob=new Blob([bytes.slice(pos,pos+e.size)]);
      const str=e.method===0?await blob.text():await new Response(blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      const doc=new DOMParser().parseFromString(str,'application/xml');if(doc.querySelector('parsererror'))throw Error('Excel 표를 읽지 못했습니다.');return doc;
    }
    const ss=await xml('xl/sharedStrings.xml');const strings=ss?[...ss.getElementsByTagName('si')].map(x=>x.textContent):[];
    const ws=await xml('xl/worksheets/sheet1.xml');if(!ws)throw Error('첫 번째 시트가 없습니다.');
    return [...ws.getElementsByTagName('row')].map(row=>{
      const a=[];for(const c of row.getElementsByTagName('c')){
        const col=(c.getAttribute('r')||'').match(/^[A-Z]+/)?.[0];if(!col)continue;
        const i=[...col].reduce((n,k)=>26*n+k.charCodeAt(0)-64,0)-1;
        const value=c.getElementsByTagName('v')[0]?.textContent||'';
        a[i]=c.getAttribute('t')==='s'?strings[Number(value)]:c.getAttribute('t')==='inlineStr'?c.getElementsByTagName('is')[0]?.textContent:value;
      }return a;
    });
  }
  function parseProduct(table,start,end,brand,file){
    if(!BG.dateValid(start)||!BG.dateValid(end)||end<start)throw Error('파일의 실제 조회 시작일과 종료일을 입력해 주세요.');
    const h=table[0]?.map(x=>String(x).replace(/^\uFEFF/,'').trim())||[];
    const pid=h.indexOf('Product ID'),name=h.indexOf('Product name');
    const transaction=h.includes('Creator-attributed GMV'),sample=h.includes('Samples shipped')&&h.includes('Videos with samples');
    if(pid<0||name<0||(!transaction&&!sample))throw Error('Affiliate Center의 영문 Transaction Analysis 또는 Sample Analysis 제품 목록을 선택해 주세요.');
    const map=transaction?headers:{'Samples shipped':'shipped'};
    const rows=[];
    for(const raw of table.slice(1)){
      const product=String(raw[pid]||'').trim();if(!product)continue;
      if(!/^\d{15,21}$/.test(product))throw Error('Product ID의 전체 자릿수를 보존한 원본을 사용해 주세요.');
      const m={};for(const [col,k] of Object.entries(map)){
        const value=String(raw[h.indexOf(col)]??'').trim();if(!value||value==='-'||value==='—')continue;
        const n=Number(value.replace(/[$,\s]/g,''));if(!Number.isFinite(n))throw Error(col+' 열의 숫자를 확인해 주세요.');m[k]=n;
      }
      if(Object.keys(m).length)rows.push({product,name:String(raw[name]||product),start,end,cc:'USD',m,source:'TikTok Affiliate Center · '+(transaction?'Transaction Analysis':'Sample Analysis')+' · '+file,family:transaction?'Affiliate Product List':'Sample Product List'});
    }
    if(!rows.length)throw Error('제품 실적 행이 없습니다.');
    return ShopOps.validate({format:'shop-ops/1',brand,rows});
  }
  async function read(file,start,end,brand){
    if(!file||file.size>20000000)throw Error('20 MB 이하의 집계 파일을 선택해 주세요.');
    if(file.name.toLowerCase().endsWith('.json'))return ShopOps.validate(JSON.parse((await file.text()).replace(/^\uFEFF/,'')));
    const table=file.name.toLowerCase().endsWith('.xlsx')?await sheet(file):csv(await file.text());
    return parseProduct(table,start,end,brand,file.name);
  }
  globalThis.OpsImport={read,parseProduct};
})();
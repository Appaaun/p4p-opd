'use strict';
{
const ACTS0=window.P4P_ACTS;
const MN=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
const WD=['อา','จ','อ','พ','พฤ','ศ','ส'],WDL=['อาทิตย์','จันทร์','อังคาร','พุธ','พฤหัสบดี','ศุกร์','เสาร์'];
const SEC={C:'บริการ OPD MED',A:'บริหาร',B:'วิชาการ',X:'เพิ่มเอง'};
const ST={w:'ทำงาน',l:'ลา',v:'Vac',o:'หยุด'};
const GR=[['แพทย์',2200,.26],['ทันตแพทย์',2200,.26],['เภสัชกร',1440,.17],['พยาบาลวิชาชีพ',1200,.143],['นักเทคนิคการแพทย์ / นักวิชาการ (ลำดับ 5)',1200,.143],['เจ้าพนักงานเทคนิค ปวส. (ลำดับ 6)',960,.114],['ผู้ช่วยพยาบาล / ผู้ช่วยทันตแพทย์ ปวช. (ลำดับ 6)',720,.086],['สายสนับสนุน ป.ตรี (ลำดับ 7)',1200,.143],['สายบริการ ม.6 ลงไป เช่น ช่วยเหลือคนไข้ (ลำดับ 8)',600,.071],['สายสนับสนุน ปวส. (ลำดับ 9)',960,.114],['สายสนับสนุน ปวช. (ลำดับ 9)',720,.086],['สายสนับสนุน ม.6 ลงไป เช่น พนักงานบริการ (ลำดับ 9)',600,.071]];
const PINS=['r133','r136','r137','r138','r139','r141','r143','r144','r146','r147','r149','r150','r151','r159','r195','r15','r33','r34','r38','r40'];
const DUP=[['r159','r195','โทรศัพท์ให้คำปรึกษา / ให้ข้อมูลผู้ป่วย'],['r103','r134','รับ-ส่งเวร']];
const LIMN={m1:'ประชุมประจำเดือนระดับโรงพยาบาล',m3:'ประชุมกลุ่มงาน',m36:'จัดทำเอกสารเบิกค่าตอบแทน'};
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n0=x=>Math.round(x*100)/100,f0=x=>n0(x).toLocaleString('th-TH'),f2=x=>(Math.round((x+1e-9)*100)/100).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
const pad=x=>String(x).padStart(2,'0');
/* ---------- สถานะและการติดต่อหลังบ้าน ---------- */
const API=(window.P4P_CONFIG||{}).API_URL||'';
const DEFSET={hosp:'',unit:'OPD MED',group:'กลุ่มภารกิจด้านการพยาบาล',head:'',hol:['2026-10-13','2026-10-23','2026-12-07','2026-12-10','2026-12-16','2026-12-31','2027-01-01']};
const STAT={draft:'กำลังกรอก',submitted:'ส่งตรวจแล้ว',returned:'ส่งกลับให้แก้',approved:'รับรองแล้ว'};
const S={users:[],people:[],rec:{},meta:{},ov:{},add:[],pay:{},set:{...DEFSET}};
const now=new Date();
let token='',me=null;
let ui={pid:null,y:now.getFullYear(),m:now.getMonth()+1,d:now.getDate(),tab:'day',sec:'pin',q:'',doc:'one',all:false};
let acts,A;
const build=()=>{acts=ACTS0.map(a=>({...a,...(S.ov[a.id]||{})})).concat(S.add);A=Object.fromEntries(acts.map(a=>[a.id,a]))};build();
const admin=()=>me?.role==='admin';
const store=(k,v)=>{try{if(v===undefined)return sessionStorage.getItem(k);if(v===null)sessionStorage.removeItem(k);else sessionStorage.setItem(k,v)}catch(e){}return null};
const pins=()=>{try{const p=JSON.parse(localStorage.getItem('p4p_pins_'+ui.pid));if(Array.isArray(p))return p}catch(e){}return PINS};
const savePins=p=>{try{localStorage.setItem('p4p_pins_'+ui.pid,JSON.stringify(p))}catch(e){}};
const api=async(action,q={})=>{let r;
 try{const x=await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...q,action,token})});r=await x.json()}
 catch(e){const x=new Error('ติดต่อระบบไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่');x.net=true;throw x}
 if(r.ok)return r;
 if(r.code==='auth'&&token)signOut(r.err);
 const x=new Error(r.err||'ระบบขัดข้อง');x.code=r.code;x.data=r.data;throw x};
const signOut=msg=>{token='';dirty.clear();store('p4p_token',null);if(msg)store('p4p_msg',msg);location.reload()};
/* บันทึกอัตโนมัติ: ส่งทีละคน-เดือน ไม่ส่งซ้อนกัน */
const dirty=new Set(),loaded=new Set();
let busy='',tm,saveErr='',saved='';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const bar=()=>{const s=$('#saved');if(!s)return;s.className='save sm '+(saveErr?'err':'mut');s.textContent=saveErr||(dirty.size||busy?'กำลังบันทึก…':saved)};
const save=()=>{dirty.add(ui.pid+'|'+ym());clearTimeout(tm);tm=setTimeout(flush,1200);bar()};
const flush=async()=>{clearTimeout(tm);if(busy||!dirty.size)return;const x=[...dirty][0],[pid,k]=x.split('|');dirty.delete(x);busy=x;bar();let again=300;
 try{const r=await api('save',{pid,ym:k,ver:meta(pid,k).ver,rec:S.rec[x]});S.meta[x]=r.meta;saveErr='';const t=new Date();saved='บันทึกแล้ว '+pad(t.getHours())+':'+pad(t.getMinutes())}
 catch(e){if(e.net||e.code==='busy'||e.code==='error'){dirty.add(x);saveErr='ยังไม่ได้บันทึก กำลังลองใหม่';again=6000}
  else{saveErr='';dirty.delete(x);if(e.data){S.rec[x]=e.data.rec;S.meta[x]=e.data.meta}if(token){show();tell(e.message+' โหลดข้อมูลล่าสุดมาแสดงแล้ว')}}}
 busy='';bar();if(dirty.size)tm=setTimeout(flush,again)};
const settle=async()=>{for(let i=0;i<80&&(busy||dirty.size);i++){if(busy)await sleep(150);else{await flush();if(saveErr)throw new Error('ยังบันทึกข้อมูลล่าสุดไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่')}}};
const meta=(pid,k)=>S.meta[pid+'|'+k]||{status:'draft',ver:0};
const canEdit=()=>!!P(ui.pid)&&loaded.has(ym())&&['draft','returned'].includes(meta(ui.pid,ym()).status);
const load=async k=>{const r=await api('month',{ym:k});for(const x of r.recs)if(!dirty.has(x.key)&&busy!==x.key){S.rec[x.key]=x.rec;S.meta[x.key]=x.meta}if(r.pay)S.pay[k]=r.pay;loaded.add(k)};
const people=()=>{S.people=S.users.filter(u=>u.p4p&&u.active);if(!P(ui.pid))ui.pid=(P(me.id)||S.people[0])?.id||null};
const ym=(y=ui.y,m=ui.m)=>y+'-'+pad(m),dim=k=>{const[y,m]=k.split('-').map(Number);return new Date(y,m,0).getDate()},wdOf=(k,d)=>{const[y,m]=k.split('-').map(Number);return new Date(y,m-1,d).getDay()};
const P=id=>S.people.find(p=>p.id===id),grp=p=>GR[p?.g]||GR[3];
const rec=(pid,k,mk)=>{const x=pid+'|'+k;return S.rec[x]||(mk?(S.rec[x]={c:{},st:{},mt:[]}):{c:{},st:{},mt:[]})};
const mult=pid=>grp(P(pid))[2];
const pts=(a,m)=>a.k==='flat'?+a.p||0:a.k==='day'?420*m:a.t*a.w*m;
const mins=a=>a.k==='flat'||a.k==='day'?0:+a.t||0;
const defSt=(k,d)=>{const w=wdOf(k,d);return w===0||w===6||S.set.hol.includes(k+'-'+pad(d))?'o':'w'};
const stOf=(pid,k,d)=>rec(pid,k).st[d]||defSt(k,d);
const full=a=>(a.g?a.g+': ':'')+a.n;
const prevK=k=>{const[y,m]=k.split('-').map(Number);return m===1?(y-1)+'-12':y+'-'+pad(m-1)};
const floor=p=>{const g=grp(p);return Math.min(g[1]/20,420*g[2])};
const calc=(pid,k)=>{const r=rec(pid,k),m=mult(pid),D=dim(k),days=[],tot={};
 for(let d=1;d<=D;d++)days[d]={d,st:stOf(pid,k,d),min:0,pts:0,ids:[]};
 for(const id in r.c){const a=A[id];if(!a)continue;for(const d in r.c[id]){const q=+r.c[id][d],x=days[d];if(!x||!(q>0))continue;x.min+=q*mins(a);x.pts+=q*pts(a,m);x.ids.push(id);(tot[id]??={q:0,p:0}).q+=q;tot[id].p+=q*pts(a,m)}}
 const L=days.slice(1);return{days,L,tot,min:L.reduce((s,x)=>s+x.min,0),pts:L.reduce((s,x)=>s+x.pts,0),work:L.filter(x=>x.ids.length).length,should:L.filter(x=>defSt(k,x.d)==='w').length,leave:L.filter(x=>x.st==='l'||x.st==='v').length}};
const sig=(r,d)=>Object.keys(r.c).filter(i=>r.c[i][d]).sort().map(i=>i+':'+r.c[i][d]).join();
const dayMsg=(pid,k,x)=>{const out=[],p=P(pid),r=rec(pid,k),d=x.d;if(!x.ids.length)return out;
 if(x.st!=='w')out.push(['bad','4.5','มีงานลงไว้ในวัน'+ST[x.st]]);
 if(x.min>420.001)out.push(['bad','4.6','เกิน 420 นาที อยู่ '+f0(x.min-420)+' นาที']);
 if(n0(x.pts)<n0(floor(p)))out.push(['warn','4.6','ต่ำกว่า '+f2(floor(p))+' แต้ม']);
 for(const[a,b,t]of DUP)if(x.ids.includes(a)&&x.ids.includes(b))out.push(['warn','4.6','ลงสองช่องที่อาจซ้ำกัน: '+t]);
 if(x.ids.some(i=>A[i].k==='day')&&x.ids.length>1)out.push(['warn','4.7','ลงงานเหมาทั้งวันพร้อมงานอื่น ถามกรรมการก่อน']);
 if(x.ids.some(i=>A[i].mt)&&!r.mt.some(t=>+t.d===d&&t.t))out.push(['warn','4.8','ยังไม่ได้ระบุเรื่องประชุม']);
 if(x.ids.length>=4){const s=sig(r,d);if(S.rec[pid+'|'+prevK(k)]&&sig(rec(pid,prevK(k)),d)===s)out.push(['warn','1.1','เหมือนวันที่ '+d+' ของเดือนก่อนทุกช่อง']);
  for(let e=1;e<d;e++)if(sig(r,e)===s){out.push(['warn','1.1','เหมือนวันที่ '+e+' ทุกช่อง']);break}}
 return out};
const checks=(pid,k)=>{const p=P(pid),c=calc(pid,k),g=grp(p),out=[],by={};
 for(const x of c.L)for(const[l,n,t]of dayMsg(pid,k,x))(by[n+'|'+t.replace(/อยู่ .*/,'').replace(/วันที่ \d+/,'วันอื่น')]??={l,n,days:[]}).days.push(x.d);
 const add=(l,n,t,x)=>out.push({l,n,t,x});
 add(c.work+c.leave>=c.should?'ok':'warn','4.2','ลงงานครบวันทำการ',`ลงงาน ${c.work} วัน ลา/vac ${c.leave} วัน จาก ${c.should} วันทำการ`);
 add(c.work>=15?'ok':'bad','4.3','วันทำการไม่น้อยกว่า 15 วัน',c.work+' วัน');
 add(p.name&&p.pos?'ok':'bad','4.4','ชื่อ ตำแหน่ง ตัวคูณ',`${p.name||'ยังไม่มีชื่อ'} · ${p.pos||'ยังไม่มีตำแหน่ง'} · ${g[2]}`);
 const day=(l,n,t,re)=>{const ks=Object.keys(by).filter(q=>re.test(q)),ds=[...new Set(ks.flatMap(q=>by[q].days))].sort((a,b)=>a-b);add(ds.length?l:'ok',n,t,ds.length?'วันที่ '+ds.join(', '):'ไม่พบ')};
 day('bad','4.5','มีงานในวันลาหรือวันหยุด',/^4\.5/);day('bad','4.6','วันที่เกิน 420 นาที',/เกิน 420/);day('warn','4.6','วันที่แต้มต่ำกว่า '+f2(floor(p)),/ต่ำกว่า/);day('warn','4.6','รายการที่อาจซ้ำ',/ซ้ำกัน/);
 add(c.pts>=g[1]?'ok':'warn','4.6','แต้มไม่ต่ำกว่า '+f0(g[1])+' ต่อเดือน',f2(c.pts)+' แต้ม');
 add(c.pts<=g[1]*2?'ok':'bad','4.6','แต้มไม่เกิน '+f0(g[1]*2)+' ต่อเดือน',f2(c.pts)+' แต้ม');
 day('warn','4.7','งานเหมาทั้งวันที่ลงพร้อมงานอื่น',/^4\.7/);
 const lim={};for(const id in c.tot)if(A[id].lim)lim[A[id].lim]=(lim[A[id].lim]||0)+c.tot[id].q;
 for(const q in lim)if(lim[q]>1)add('bad','4.7',(LIMN[q]||q)+' เกิน 1 ครั้งต่อเดือน',lim[q]+' ครั้ง');
 day('warn','4.8','ประชุมที่ยังไม่ระบุเรื่อง',/^4\.8/);day('warn','1.1','วันที่ตัวเลขเหมือนวันอื่นทุกช่อง',/^1\.1/);return out};
/* ---------- กล่องโต้ตอบ ---------- */
const dlg=(html,yes,no)=>new Promise(r=>{const d=$('#dlg');$('#dlgT').innerHTML=html;$('#dlgY').textContent=yes;$('#dlgN').hidden=!no;d.returnValue='no';d.onclose=()=>r(d.returnValue==='yes');d.showModal()});
const ask=(t,y='ตกลง')=>dlg(`<p>${esc(t)}</p>`,y,true);
const tell=t=>dlg(`<p>${esc(t)}</p>`,'ปิด',false);
const askText=async(t,y)=>{const p=dlg(`<p><label for="dlgI">${esc(t)}</label></p><input id="dlgI" maxlength="300">`,y,true);$('#dlgI').focus();return await p?$('#dlgI').value.trim():null};
const run=async f=>{try{await f()}catch(e){if(token)await tell(e.message)}};
/* ---------- หัวหน้าจอ ---------- */
const tabs=()=>[...(admin()?[['over','ภาพรวม']]:[]),['day','กรอกรายวัน'],['grid','ตารางทั้งเดือน'],['sum','ตรวจและสรุป'],['print','พิมพ์'],...(admin()?[['users','ผู้ใช้'],['set','ตั้งค่า']]:[]),['logs','ประวัติ'],['acc','บัญชี']];
const head=()=>{$('#lblP').hidden=!admin();$('#selP').innerHTML=S.people.map(p=>`<option value="${esc(p.id)}"${p.id===ui.pid?' selected':''}>${esc(p.name)}</option>`).join('');
 $('#selM').innerHTML=MN.map((x,i)=>`<option value="${i+1}"${i+1===ui.m?' selected':''}>${x}</option>`).join('');
 let ys='';for(let y=2026;y<=Math.max(2031,ui.y);y++)ys+=`<option value="${y}"${y===ui.y?' selected':''}>${y+543}</option>`;$('#selY').innerHTML=ys;
 $('#meName').textContent=me.name+(admin()?' (แอดมิน)':'');
 $('#tabs').innerHTML=tabs().map(([k,t])=>`<button role="tab" data-tab="${k}" aria-selected="${ui.tab===k}">${t}</button>`).join('')+`<span id="saved"></span>`;bar()};
const statBar=()=>{const m=meta(ui.pid,ym()),own=ui.pid===me.id,b=[];
 if(m.status==='draft'||m.status==='returned')b.push('<button class="pri" data-submit>ส่งตรวจ</button>');
 if(m.status==='submitted'){if(admin()&&!own)b.push('<button class="pri" data-review="approve">รับรอง</button>');if(admin()&&!own)b.push('<button data-review="return">ส่งกลับให้แก้</button>');else b.push('<button data-recall>ดึงกลับมาแก้</button>')}
 if(m.status==='approved'&&admin())b.push('<button data-review="return">ส่งกลับให้แก้</button>');
 return`<div class="stat"><span class="st ${esc(m.status)}">${STAT[m.status]||''}</span><span class="sp">${m.status==='returned'&&m.note?'สิ่งที่ต้องแก้: '+esc(m.note):m.at?`<span class="mut sm">ล่าสุด ${esc(m.by)} ${esc(m.at)}</span>`:''}</span>${b.join('')}</div>`};
const lock=()=>{if(canEdit())return;document.querySelectorAll('#left .row input,#left .qty button,#view [data-st],#side .mt input,#side .mt button,#side [data-clear],.grid input').forEach(x=>x.disabled=true)};
/* day */
const strip=()=>{const k=ym(),c=calc(ui.pid,k);return c.L.map(x=>{const h=Math.min(76,x.min/420*70),bad=x.min>420.001||(x.st!=='w'&&x.ids.length);return`<button data-day="${x.d}" aria-pressed="${x.d===ui.d}" aria-label="วันที่ ${x.d} ${f0(x.min)} นาที ${ST[x.st]}" class="${bad?'bad':''}${x.st!=='w'?' off':''}"><span class="box"><i class="fill" style="height:${h}%"></i>${x.min?`<span class="v">${f0(x.min)}</span>`:x.st!=='w'?`<span class="tag">${ST[x.st]}</span>`:''}</span><span class="dn">${x.d}</span><span class="wd">${WD[wdOf(k,x.d)]}</span></button>`}).join('')};
const regular=()=>{const r=rec(ui.pid,ym()),pin=pins();return acts.filter(a=>pin.includes(a.id)||r.c[a.id])};
const list=()=>{let L;const q=ui.q.trim().toLowerCase();if(q)L=acts.filter(a=>full(a).toLowerCase().includes(q));else L=ui.sec==='pin'?regular():acts.filter(a=>a.s===ui.sec);
 const pin=pins(),r=rec(ui.pid,ym()),m=mult(ui.pid);let g0=null;
 if(!L.length)return`<div class="empty">${q?'ไม่พบกิจกรรมที่ค้นหา':'ยังไม่มีรายการ'}</div>`;
 L=[...L].sort((a,b)=>'CABX'.indexOf(a.s)-'CABX'.indexOf(b.s));
 return L.map(a=>{const g=SEC[a.s]+(a.g?' / '+a.g:''),hd=g!==g0?`<div class="grp">${esc(g)}</div>`:'';g0=g;const v=r.c[a.id]?.[ui.d]??'';
  const u=a.k==='flat'?'เหมา '+f2(pts(a,m))+' แต้ม':a.k==='day'?'เหมาทั้งวัน '+f2(pts(a,m))+' แต้ม':a.k==='min'?'กรอกนาทีจริง, น้ำหนัก '+a.w:`${a.t} นาที × ${a.w} = ${f2(pts(a,m))} แต้ม`;
  return hd+`<div class="row${v?' has':''}" data-id="${esc(a.id)}"><button class="pin" data-pin aria-pressed="${pin.includes(a.id)}" aria-label="ปักเป็นรายการประจำ" title="ปักเป็นรายการประจำ">${pin.includes(a.id)?'★':'☆'}</button><label for="q-${esc(a.id)}">${esc(a.n)}<br><span class="sm mut">${u}</span></label><div class="qty"><button data-s="-1" aria-label="ลด">−</button><input id="q-${esc(a.id)}" inputmode="decimal" data-q value="${esc(v)}" aria-label="จำนวน${esc(a.u)}"><button data-s="1" aria-label="เพิ่ม">+</button></div><div class="out">${out(a,v,m)}</div></div>`}).join('')};
const out=(a,v,m)=>v>0?`<b class="num">${f2(v*pts(a,m))}</b> แต้ม<br><span class="num">${f0(v*mins(a))} นาที</span>`:`<span class="mut">${esc(a.u)}</span>`;
const side=()=>{const k=ym(),x=calc(ui.pid,k).days[ui.d],p=P(ui.pid),ms=dayMsg(ui.pid,k,x),r=rec(ui.pid,k),need=x.ids.some(i=>A[i].mt),mt=r.mt.map((t,i)=>({...t,i})).filter(t=>+t.d===ui.d);
 return`<h2>วัน${WDL[wdOf(k,ui.d)]}ที่ ${ui.d} ${MN[ui.m-1]} ${ui.y+543}</h2><div class="seg" role="group" aria-label="สถานะวัน">${Object.entries(ST).map(([s,t])=>`<button data-st="${s}" aria-pressed="${x.st===s}">${t}</button>`).join('')}</div>
 <div><span class="big num">${f0(x.min)}</span> / 420 นาที</div><div class="meter${x.min>420.001?' bad':''}"><i style="width:${Math.min(100,x.min/4.2)}%"></i></div>
 <div style="margin-bottom:10px"><span class="big num">${f2(x.pts)}</span> แต้ม <span class="mut">(เกณฑ์ ${f2(floor(p))})</span></div>
 ${ms.map(([l,n,t])=>`<div class="msg ${l}">${esc(t)} <span class="sm">(ข้อ ${n})</span></div>`).join('')}${x.ids.length&&!ms.length?'<div class="msg ok">ผ่านเกณฑ์ของวันนี้</div>':''}
 ${need||mt.length?`<div class="mt"><h3>รายการประชุม</h3>${mt.map(t=>`<div data-mt="${t.i}"><input data-f="t" value="${esc(t.t)}" placeholder="เรื่องที่ประชุม" aria-label="เรื่องที่ประชุม"><div class="two"><input data-f="a" type="time" value="${esc(t.a)}" aria-label="เริ่ม"><input data-f="b" type="time" value="${esc(t.b)}" aria-label="เลิก"></div><button class="lnk" data-mtdel>ลบรายการนี้</button></div>`).join('')}<button data-mtadd>เพิ่มรายการประชุม</button></div>`:''}
 <div class="two" style="margin-top:14px"><button data-go="-1">วันก่อน</button><button data-go="1" class="pri">วันถัดไป</button></div>${x.ids.length?'<button class="lnk" data-clear>ล้างงานวันนี้</button>':''}`};
const vDay=()=>statBar()+`<div class="strip" id="strip">${strip()}</div><div class="cols"><div id="left">${left()}</div><aside class="side" id="side">${side()}</aside></div>`;
const left=()=>{const s=stOf(ui.pid,ym(),ui.d);const off=s!=='w'?`<div class="empty"><p>วันนี้ตั้งเป็นวัน${ST[s]} จึงปิดช่องกรอกไว้</p><button data-st="w">เปลี่ยนเป็นวันทำงาน</button></div>`:'';if(off&&!calc(ui.pid,ym()).days[ui.d].ids.length)return off;
 return`${off}<div class="tools"><input id="q" type="search" placeholder="ค้นหากิจกรรม เช่น คัดกรอง" value="${esc(ui.q)}" aria-label="ค้นหากิจกรรม"></div><div class="chips">${[['pin','★ รายการประจำ'],...Object.entries(SEC).filter(([k])=>k!=='X'||S.add.length)].map(([k,t])=>`<button data-sec="${k}" aria-pressed="${ui.sec===k&&!ui.q}">${t}</button>`).join('')}</div><div id="list">${list()}</div>`};
const tick=()=>{if($('#strip')){const sc=$('#strip').scrollLeft;$('#strip').innerHTML=strip();$('#strip').scrollLeft=sc}if($('#side')&&!$('#side').contains(document.activeElement))$('#side').innerHTML=side();lock();foot()};
const foot=()=>{const f=$('#foot');if(ui.tab!=='day'||!loaded.has(ym())||!ui.pid){f.style.display='none';return}f.style.display='';const x=calc(ui.pid,ym()).days[ui.d];f.className='foot'+(x.min>420.001?' bad':'');f.innerHTML=`<span>วันที่ ${ui.d}</span><b class="num">${f0(x.min)} / 420 นาที</b><b class="num">${f2(x.pts)} แต้ม</b>`};
const setQ=(id,d,v)=>{if(!canEdit())return 0;const r=rec(ui.pid,ym(),true),q=Math.max(0,parseFloat(String(v).replace(',','.'))||0);r.c[id]??={};if(q>0)r.c[id][d]=n0(q);else delete r.c[id][d];if(!Object.keys(r.c[id]).length)delete r.c[id];save();return q};
/* grid */
const vGrid=()=>{const k=ym(),D=dim(k),r=rec(ui.pid,k),c=calc(ui.pid,k),L=[...regular()].sort((a,b)=>'CABX'.indexOf(a.s)-'CABX'.indexOf(b.s)),ds=[...Array(D)].map((_,i)=>i+1);
 return statBar()+`<p class="mut">แสดงรายการประจำและรายการที่ลงแล้ว ใช้ปุ่มลูกศรเลื่อนช่อง ช่องสีเทาคือวันลาหรือวันหยุด</p><div class="scroll"><table class="grid"><thead><tr><th class="nm">กิจกรรม</th>${ds.map(d=>`<th>${d}<br>${WD[wdOf(k,d)]}</th>`).join('')}<th>รวม</th></tr></thead><tbody>${L.map((a,i)=>`<tr><th class="nm" scope="row">${esc(full(a))}</th>${ds.map(d=>{const o=c.days[d].st!=='w',v=r.c[a.id]?.[d]??'';return`<td class="${o?'o':''}">${o&&!v?'':`<input inputmode="decimal" data-g="${esc(a.id)}" data-d="${d}" data-r="${i}" value="${esc(v)}" aria-label="${esc(a.n)} วันที่ ${d}">`}</td>`}).join('')}<td class="num" data-tot="${esc(a.id)}">${f0(c.tot[a.id]?.q||0)}</td></tr>`).join('')}</tbody><tfoot id="gf">${gfoot()}</tfoot></table></div>`};
const gfoot=()=>{const c=calc(ui.pid,ym());return`<tr><td class="nm">นาที</td>${c.L.map(x=>`<td class="${x.min>420.001?'bad':''}">${x.min?f0(x.min):''}</td>`).join('')}<td>${f0(c.min)}</td></tr><tr><td class="nm">แต้ม</td>${c.L.map(x=>`<td>${x.pts?x.pts.toFixed(1):''}</td>`).join('')}<td>${f2(c.pts)}</td></tr>`};
/* summary */
const vSum=()=>{const k=ym(),c=calc(ui.pid,k),p=P(ui.pid),g=grp(p),top=Object.entries(c.tot).sort((a,b)=>b[1].p-a[1].p).slice(0,5),w={ok:'ผ่าน',warn:'ต้องดู',bad:'ไม่ผ่าน'};
 return statBar()+`<div class="kpi"><div><b class="num">${f2(c.pts)}</b>แต้มรวม</div><div><b class="num">${f2(c.pts-g[1])}</b>${c.pts<g[1]?'ยังไม่ถึงแต้มประกัน':'เกินแต้มประกัน'} ${f0(g[1])}</div><div><b class="num">${f0(c.min)}</b>นาทีรวม</div><div><b class="num">${c.work}</b>วันที่ลงงาน</div></div>
 <section><h2>ผลตามแนวทางตรวจสอบ</h2><div class="scroll"><table class="t"><thead><tr><th>ข้อ</th><th>เกณฑ์</th><th>ผล</th><th>รายละเอียด</th></tr></thead><tbody>${checks(ui.pid,k).map(x=>`<tr><td>${x.n}</td><td>${esc(x.t)}</td><td><span class="st ${x.l}">${w[x.l]}</span></td><td>${esc(x.x)}</td></tr>`).join('')}</tbody></table></div></section>
 <section><h2>กิจกรรมที่แต้มสูงสุด 5 ลำดับ (ข้อ 6.2)</h2>${top.length?`<div class="scroll"><table class="t"><thead><tr><th>กิจกรรม</th><th class="r">จำนวน</th><th class="r">แต้ม</th><th class="r">สัดส่วน</th></tr></thead><tbody>${top.map(([i,x])=>`<tr><td>${esc(full(A[i]))}</td><td class="r num">${f0(x.q)}</td><td class="r num">${f2(x.p)}</td><td class="r num">${Math.round(x.p/c.pts*100)}%</td></tr>`).join('')}</tbody></table></div>`:'<p class="mut">ยังไม่ได้ลงงานเดือนนี้</p>'}</section>`};
/* print */
const formP=(pid,k,all)=>{const p=P(pid),g=grp(p),c=calc(pid,k),r=rec(pid,k),D=dim(k),ds=[...Array(D)].map((_,i)=>i+1),[y,m]=k.split('-').map(Number),mm=g[2];let L=acts.filter(a=>all||c.tot[a.id]),s0='';L=[...L].sort((a,b)=>'ABCX'.indexOf(a.s)-'ABCX'.indexOf(b.s));
 const oc=d=>c.days[d].st!=='w'?' x':'',lv=Object.entries(ST).filter(([s])=>s==='l'||s==='v').map(([s,t])=>{const q=c.L.filter(x=>x.st===s).map(x=>x.d);return q.length?`${t}: วันที่ ${q.join(', ')}`:''}).filter(Boolean).join('  ');
 return`<div class="paper"><h4>แบบบันทึกภาระงาน P4P ${esc(S.set.group)} ${esc(S.set.hosp)}</h4><div class="hd"><span><b>ชื่อ</b> ${esc(p.name)}</span><span><b>ตำแหน่ง</b> ${esc(p.pos)}</span><span><b>หน่วยงาน</b> ${esc(S.set.unit)}</span><span><b>ประจำเดือน</b> ${MN[m-1]} ${y+543}</span><span><b>ตัวคูณ</b> ${mm}</span><span><b>แต้มประกัน</b> ${f0(g[1])}</span><span><b>คะแนนรวม</b> ${f2(c.pts)}</span><span><b>สถานะ</b> ${STAT[meta(pid,k).status]}</span></div>
 <table class="p4"><colgroup><col style="width:72mm"><col style="width:10mm"><col style="width:9mm"><col style="width:9mm"><col style="width:11mm">${ds.map(()=>'<col>').join('')}<col style="width:11mm"><col style="width:15mm"></colgroup><thead><tr><th rowspan="2">กิจกรรม</th><th rowspan="2">หน่วย</th><th rowspan="2">เวลา</th><th rowspan="2">นน.</th><th rowspan="2">แต้ม</th><th colspan="${D}">วันที่</th><th rowspan="2">รวม</th><th rowspan="2">แต้มรวม</th></tr><tr>${ds.map(d=>`<th class="d${oc(d)}">${d}</th>`).join('')}</tr></thead><tbody>${L.length?L.map(a=>{const h=a.s!==s0?`<tr class="sec"><td colspan="${D+7}">${SEC[a.s]}</td></tr>`:'';s0=a.s;const t=c.tot[a.id];return h+`<tr><td>${esc(full(a))}</td><td class="c">${esc(a.u)}</td><td class="c">${a.k==='flat'||a.k==='day'?'เหมา':a.k==='min'?'จริง':esc(a.t)}</td><td class="c">${esc(a.w??1)}</td><td class="rt">${f2(pts(a,mm))}</td>${ds.map(d=>{const v=r.c[a.id]?.[d];return`<td class="d${oc(d)}${String(v||'').length>2?' d3':''}">${v?esc(v):''}</td>`}).join('')}<td class="rt">${t?f0(t.q):''}</td><td class="rt">${t?f2(t.p):''}</td></tr>`}).join(''):`<tr><td colspan="${D+7}" class="c">ยังไม่ได้ลงงาน</td></tr>`}
 <tr><td colspan="5"><b>เวลารวม/วัน (นาที)</b></td>${ds.map(d=>`<td class="d vt${oc(d)}"><span>${c.days[d].min?f0(c.days[d].min):''}</span></td>`).join('')}<td colspan="2" class="rt"><b>${f0(c.min)}</b></td></tr><tr><td colspan="5"><b>แต้มรวม/วัน</b></td>${ds.map(d=>`<td class="d vt${oc(d)}"><span>${c.days[d].pts?f2(c.days[d].pts):''}</span></td>`).join('')}<td colspan="2" class="rt"><b>${f2(c.pts)}</b></td></tr></tbody></table>
 ${lv?`<div style="margin-top:2mm">${lv}</div>`:''}${r.mt.length?`<div class="ml"><b>รายการประชุม</b><table><thead><tr><th style="width:30mm">วันที่</th><th style="width:40mm">เวลา</th><th>เรื่อง</th></tr></thead><tbody>${[...r.mt].sort((a,b)=>a.d-b.d).map(t=>`<tr><td class="c">${esc(t.d)} ${MN[m-1]}</td><td class="c">${esc(t.a||'')}${t.b?' ถึง '+esc(t.b):''}</td><td>${esc(t.t)}</td></tr>`).join('')}</tbody></table></div>`:''}
 <div class="sg">${sign('ผู้ปฏิบัติงาน',p.name)}${sign('หัวหน้าหน่วยงาน',S.set.head)}${sign('ผู้ตรวจสอบ','')}</div></div>`};
const sign=(t,n)=>`<div>ลงชื่อ ..............................................<br>(${n?esc(n):'..............................................'})<br>${t}<br>วันที่ ........../........../..........</div>`;
const pay=k=>S.pay[k]||{rate:'',adm:{}};
const payRow=(p,k)=>{const g=grp(p),c=calc(p.id,k),pa=pay(k),ex=Math.max(0,c.pts-g[1]),okd=c.work>=15,r=parseFloat(pa.rate),adm=parseFloat(pa.adm[p.id])||0,w=isNaN(r)?null:okd?ex*r:0;return{g,c,ex,okd,w,adm,sum:w===null?null:w+adm}};
const formPay=k=>{const[y,m]=k.split('-').map(Number),pa=pay(k),R=S.people.map(p=>[p,payRow(p,k)]),T=f=>R.reduce((s,x)=>s+(f(x[1])||0),0),has=pa.rate!==''&&!isNaN(parseFloat(pa.rate));
 return`<div class="paper"><h4>รายละเอียดการเบิกจ่ายค่าตอบแทนตามภาระงาน (P4P)</h4><div class="hd" style="justify-content:center"><span>${esc(S.set.unit)}</span><span>${esc(S.set.group)}</span><span>${esc(S.set.hosp)}</span><span>ประจำเดือน ${MN[m-1]} ${y+543}</span></div><table><colgroup><col style="width:10mm"><col style="width:46mm"><col style="width:46mm">${'<col>'.repeat(8)}<col style="width:34mm"></colgroup><thead><tr><th>ลำดับ</th><th>ชื่อ-สกุล</th><th>ตำแหน่ง</th><th>แต้มประกันต่อวัน</th><th>แต้มประกันมาตรฐาน</th><th>รวมแต้มที่ทำได้</th><th>แต้มที่เกินประกัน</th><th>บาทต่อ 1 แต้ม</th><th>ค่าตอบแทนตามภาระงาน</th><th>ค่าตอบแทนงานบริหาร</th><th>จำนวนเงิน (บาท)</th><th>ผู้รับเงิน</th></tr></thead><tbody>${R.map(([p,x],i)=>`<tr style="height:9mm"><td class="c">${i+1}</td><td>${esc(p.name)}</td><td>${esc(p.pos)}</td><td class="rt">${f0(x.g[1]/20)}</td><td class="rt">${f0(x.g[1])}</td><td class="rt">${f2(x.c.pts)}</td><td class="rt">${f2(x.ex)}</td><td class="rt">${has?f2(parseFloat(pa.rate)):''}</td><td class="rt">${x.w===null?'':f2(x.w)}</td><td class="rt">${x.adm?f2(x.adm):''}</td><td class="rt">${x.sum===null?'':f2(x.sum)}</td><td>${x.okd?'':'ลงงานไม่ครบ 15 วัน'}</td></tr>`).join('')}<tr><td colspan="6" class="rt"><b>รวม</b></td><td class="rt"><b>${f2(T(x=>x.ex))}</b></td><td></td><td class="rt"><b>${has?f2(T(x=>x.w)):''}</b></td><td class="rt"><b>${T(x=>x.adm)?f2(T(x=>x.adm)):''}</b></td><td class="rt"><b>${has?f2(T(x=>x.sum)):''}</b></td><td></td></tr></tbody></table><div class="sg">${sign('ผู้จัดทำ','')}${sign('หัวหน้าหน่วยงาน',S.set.head)}${sign('ผู้ตรวจสอบ','')}</div></div>`};
const docHTML=()=>ui.doc==='pay'?formPay(ym()):(ui.doc==='all'?S.people:[P(ui.pid)]).map(p=>formP(p.id,ym(),ui.all)).join('');
const vPrint=()=>{const bad=ui.doc==='pay'?[]:(ui.doc==='all'?S.people:[P(ui.pid)]).flatMap(p=>checks(p.id,ym()).filter(x=>x.l==='bad').map(x=>p.name+': '+x.t)),pa=pay(ym());
 return`<div class="tools"><select id="doc" aria-label="เอกสารที่จะพิมพ์"><option value="one"${ui.doc==='one'?' selected':''}>แบบบันทึก P4P คนที่เลือก</option>${admin()?`<option value="all"${ui.doc==='all'?' selected':''}>แบบบันทึก P4P ทุกคน</option>`:''}<option value="pay"${ui.doc==='pay'?' selected':''}>ใบรายละเอียดการเบิกจ่าย</option></select>${ui.doc!=='pay'?`<label style="display:flex;align-items:center;gap:8px"><input type="checkbox" id="all" style="min-height:22px;width:22px;flex:none"${ui.all?' checked':''}> พิมพ์กิจกรรมทุกข้อ</label>`:''}<button class="pri" data-print>พิมพ์ / บันทึก PDF</button><button data-csv>ส่งออกตารางไป Excel</button></div>
 ${bad.length?`<div class="msg bad"><b>ยังมีข้อที่ไม่ผ่านเกณฑ์</b><br>${bad.map(esc).join('<br>')}</div>`:''}
 ${ui.doc==='pay'&&!admin()&&!pa.rate?'<div class="msg warn">แอดมินยังไม่ได้ใส่เงินต่อแต้มของเดือนนี้ ช่องเงินจึงว่างไว้</div>':''}${ui.doc==='pay'&&admin()?`<section><p>ใส่เงินต่อแต้มที่โรงพยาบาลประกาศ ถ้าเว้นว่าง ช่องเงินจะว่างไว้ให้เขียนเอง</p><div class="scroll"><table class="t" style="max-width:640px"><tbody><tr><td><label for="rate">เงินต่อ 1 แต้ม (บาท)</label></td><td><input id="rate" inputmode="decimal" value="${esc(pa.rate)}"></td></tr>${S.people.map(p=>`<tr><td><label for="ad-${esc(p.id)}">ค่าตอบแทนงานบริหาร: ${esc(p.name)}</label></td><td><input id="ad-${esc(p.id)}" inputmode="decimal" data-adm="${esc(p.id)}" value="${esc(pa.adm[p.id]||'')}"></td></tr>`).join('')}</tbody></table></div></section>`:''}
 <div class="paperbox" id="paper">${docHTML()}</div>`};
const alist=q=>{q=q.trim().toLowerCase();const L=q?acts.filter(a=>full(a).toLowerCase().includes(q)):S.add.concat(acts.filter(a=>S.ov[a.id]));if(!L.length)return`<p class="mut">${q?'ไม่พบกิจกรรม':'พิมพ์ชื่อกิจกรรมในช่องค้นหาเพื่อแก้เวลาหรือน้ำหนัก'}</p>`;
 return`<table class="t" style="min-width:720px"><thead><tr><th>กิจกรรม</th><th style="width:110px">หน่วย</th><th style="width:170px">วิธีคิด</th><th style="width:100px">นาที/แต้ม</th><th style="width:100px">น้ำหนัก</th></tr></thead><tbody>${L.map(a=>`<tr data-a="${esc(a.id)}"><td>${a.s==='X'?`<input data-f="n" value="${esc(a.n)}" aria-label="ชื่อกิจกรรม">`:esc(full(a))}</td><td><input data-f="u" value="${esc(a.u)}" aria-label="หน่วย"></td><td><select data-f="k" aria-label="วิธีคิด">${[['time','นาที × น้ำหนัก'],['min','กรอกนาทีจริง'],['flat','เหมาเป็นแต้ม'],['day','เหมาทั้งวัน']].map(([v,t])=>`<option value="${v}"${a.k===v?' selected':''}>${t}</option>`).join('')}</select></td><td>${a.k==='day'||a.k==='min'?'':`<input data-f="${a.k==='flat'?'p':'t'}" inputmode="decimal" value="${esc(a.k==='flat'?a.p:a.t)}" aria-label="นาทีหรือแต้ม">`}</td><td>${a.k==='time'||a.k==='min'?`<input data-f="w" inputmode="decimal" value="${esc(a.w)}" aria-label="น้ำหนัก">`:''}</td></tr>`).join('')}</tbody></table>`};
const dl=(name,text,type)=>{const u=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000)};
/* ---------- หน้าแอดมิน ---------- */
const vOver=()=>{const k=ym(),cnt=s=>S.people.filter(p=>meta(p.id,k).status===s).length;
 if(!S.people.length)return'<div class="empty"><p>ยังไม่มีผู้ปฏิบัติงาน</p><button class="pri" data-tab="users">เพิ่มผู้ใช้</button></div>';
 return`<div class="kpi"><div><b>${S.people.length}</b>คนทั้งหมด</div><div><b>${cnt('submitted')}</b>รอตรวจ</div><div><b>${cnt('approved')}</b>รับรองแล้ว</div><div><b>${cnt('draft')+cnt('returned')}</b>ยังไม่ส่ง</div></div>
 <div class="tools"><h2 style="margin:0 auto 0 0">${MN[ui.m-1]} ${ui.y+543}</h2><button data-reload>โหลดข้อมูลล่าสุด</button></div>
 <div class="scroll"><table class="t" style="min-width:820px"><thead><tr><th>ชื่อ</th><th>สถานะ</th><th class="r">วัน</th><th class="r">แต้ม</th><th class="r">เทียบแต้มประกัน</th><th>ข้อที่ไม่ผ่าน</th><th></th></tr></thead><tbody>${S.people.map(p=>{const c=calc(p.id,k),m=meta(p.id,k),b=c.work?checks(p.id,k).filter(x=>x.l==='bad'):[];return`<tr data-pid="${esc(p.id)}"><td>${esc(p.name)}<br><span class="sm mut">${esc(p.pos)}</span></td><td><span class="st ${esc(m.status)}">${STAT[m.status]}</span></td><td class="r num">${c.work}</td><td class="r num">${f2(c.pts)}</td><td class="r num">${f2(c.pts-grp(p)[1])}</td><td>${b.length?b.map(x=>esc(x.t)).join('<br>'):c.work?'ไม่มี':''}</td><td><button data-open>เปิดดู</button></td></tr>`}).join('')}</tbody></table></div>`};
const grpSel=(v,id)=>`<select data-f="g" ${id?`id="${id}"`:'aria-label="กลุ่มตำแหน่ง"'}>${GR.map((g,i)=>`<option value="${i}"${i===v?' selected':''}>${g[0]} (${f0(g[1])} แต้ม, ${g[2]})</option>`).join('')}</select>`;
const vUsers=()=>`<section><h2>เพิ่มผู้ใช้</h2><form id="addU" class="form" autocomplete="off"><div class="fld"><label for="nu">ชื่อผู้ใช้สำหรับเข้าระบบ</label><input id="nu" data-f="username" required></div><div class="fld"><label for="nn">ชื่อ-สกุล</label><input id="nn" data-f="name" required></div><div class="fld"><label for="np">ตำแหน่ง</label><input id="np" data-f="pos"></div><div class="fld"><label for="ng">กลุ่มในตารางประกันแต้ม</label>${grpSel(3,'ng')}</div><div class="fld"><label for="nr">สิทธิ์</label><select id="nr" data-f="role"><option value="staff">เจ้าหน้าที่</option><option value="admin">แอดมิน</option></select></div><button class="pri">เพิ่มผู้ใช้</button></form><p class="mut sm" style="margin-top:8px">ระบบจะออกรหัสผ่านชั่วคราวให้ และให้เจ้าตัวตั้งรหัสใหม่ตอนเข้าครั้งแรก</p></section>
 <section><h2>ผู้ใช้ทั้งหมด</h2><div class="scroll"><table class="t" style="min-width:1120px"><thead><tr><th>ชื่อผู้ใช้</th><th>ชื่อ-สกุล</th><th>ตำแหน่ง</th><th>กลุ่ม</th><th>สิทธิ์</th><th>กรอก P4P</th><th>ใช้งานได้</th><th></th></tr></thead><tbody>${S.users.map(u=>`<tr data-u="${esc(u.id)}"><td>${esc(u.username)}${u.must?'<br><span class="sm mut">ยังไม่ตั้งรหัส</span>':''}</td><td><input data-f="name" value="${esc(u.name)}" aria-label="ชื่อ-สกุล"></td><td><input data-f="pos" value="${esc(u.pos)}" aria-label="ตำแหน่ง"></td><td style="max-width:210px">${grpSel(u.g)}</td><td><select data-f="role" aria-label="สิทธิ์"><option value="staff">เจ้าหน้าที่</option><option value="admin"${u.role==='admin'?' selected':''}>แอดมิน</option></select></td><td><input type="checkbox" data-f="p4p" aria-label="กรอก P4P"${u.p4p?' checked':''}></td><td><input type="checkbox" data-f="active" aria-label="ใช้งานได้"${u.active?' checked':''}></td><td><div class="acts"><button data-usave>บันทึก</button>${u.id!==me.id?'<button data-ureset>รีเซ็ตรหัส</button>':''}</div></td></tr>`).join('')}</tbody></table></div></section>`;
const vSet=()=>`<section><h2>หัวกระดาษ</h2><table class="t" style="max-width:640px"><tbody>${[['hosp','โรงพยาบาล'],['group','กลุ่มภารกิจ'],['unit','หน่วยงาน'],['head','ชื่อหัวหน้าหน่วยงาน']].map(([k,t])=>`<tr><td><label for="s-${k}">${t}</label></td><td><input id="s-${k}" data-set="${k}" value="${esc(S.set[k])}"></td></tr>`).join('')}</tbody></table></section>
 <section><h2>วันหยุดราชการ</h2><p class="mut">เสาร์อาทิตย์เป็นวันหยุดอยู่แล้ว ใส่เฉพาะวันหยุดที่ตรงวันจันทร์ถึงศุกร์</p><div class="chips">${[...S.set.hol].sort().map(h=>{const[y,m,d]=h.split('-').map(Number);return`<button data-hdel="${esc(h)}" title="ลบ">${d} ${MN[m-1]||''} ${y+543} ×</button>`}).join('')}</div><div class="tools"><input type="date" id="hd" style="flex:0 1 200px" aria-label="วันหยุด"><button data-hadd>เพิ่มวันหยุด</button></div></section>
 <section><h2>กิจกรรม เวลา และน้ำหนัก</h2><p class="mut">แก้แล้วมีผลกับแต้มของทุกเดือน รวมถึงเดือนที่รับรองไปแล้ว</p><div class="tools"><input id="aq" type="search" placeholder="ค้นหากิจกรรมที่จะแก้" aria-label="ค้นหากิจกรรมที่จะแก้"><button data-aadd>เพิ่มกิจกรรม</button></div><div class="scroll" id="alist">${alist('')}</div></section>`;
const vLogs=()=>`<section><h2>${admin()?'ประวัติ 200 รายการล่าสุด':'ประวัติการแก้ข้อมูลของคุณ'}</h2><div class="scroll" id="logs">กำลังโหลด…</div></section>`;
const vAcc=()=>`<section style="max-width:400px"><h2>เปลี่ยนรหัสผ่าน</h2>${pwForm(false)}</section>`;
const pwForm=first=>`<form id="pwF">${first?'':'<div class="fld"><label for="pw0">รหัสผ่านเดิม</label><input id="pw0" type="password" autocomplete="current-password" required></div>'}<div class="fld"><label for="pw1">รหัสผ่านใหม่ อย่างน้อย 8 ตัว</label><input id="pw1" type="password" minlength="8" autocomplete="new-password" required></div><div class="fld"><label for="pw2">รหัสผ่านใหม่อีกครั้ง</label><input id="pw2" type="password" minlength="8" autocomplete="new-password" required></div><div id="pwE" role="alert"></div><button class="pri">ตั้งรหัสผ่าน</button></form>`;
/* ---------- แสดงผล ---------- */
const V={over:vOver,day:vDay,grid:vGrid,sum:vSum,print:vPrint,users:vUsers,set:vSet,logs:vLogs,acc:vAcc},MONTHLY=['over','day','grid','sum','print'];
const show=()=>{ui.d=Math.min(ui.d,dim(ym()));head();const k=ym(),v=$('#view');
 if(MONTHLY.includes(ui.tab)){
  if(!loaded.has(k)){v.innerHTML='<div class="empty">กำลังโหลด…</div>';foot();load(k).then(()=>{if(ym()===k&&MONTHLY.includes(ui.tab))show()}).catch(e=>{if(token&&ym()===k)v.innerHTML=`<div class="empty"><p>${esc(e.message)}</p><button data-retry>ลองใหม่</button></div>`});return}
  if(ui.tab!=='over'&&!ui.pid){v.innerHTML=`<div class="empty">${admin()?'ยังไม่มีผู้ที่ตั้งให้กรอก P4P เพิ่มได้ในแท็บผู้ใช้':'บัญชีนี้ไม่ได้ตั้งให้กรอก P4P ติดต่อแอดมิน'}</div>`;foot();return}}
 v.innerHTML=V[ui.tab]();foot();lock();
 const b=$('#strip [aria-pressed=true]');if(b){const s=$('#strip');s.scrollLeft=b.offsetLeft-s.clientWidth/2}
 if(ui.tab==='logs')run(async()=>{const r=await api('logs');if($('#logs'))$('#logs').innerHTML=`<table class="t"><thead><tr><th>เวลา</th><th>ผู้ใช้</th><th>รายการ</th><th>รายละเอียด</th></tr></thead><tbody>${r.logs.map(x=>`<tr>${x.map(y=>`<td>${esc(y.replace(/\[([rx][a-z0-9]+)\]/g,(z,i)=>A[i]?full(A[i]):z))}</td>`).join('')}</tr>`).join('')||'<tr><td colspan="4">ยังไม่มีประวัติ</td></tr>'}</tbody></table>`})};
const setSt=async s=>{if(!canEdit())return;const k=ym(),d=ui.d,x=calc(ui.pid,k).days[d];if(s!=='w'&&x.ids.length){if(!await ask(`วันที่ ${d} ลงงานไว้ ${x.ids.length} รายการ ถ้าเปลี่ยนเป็นวัน${ST[s]} งานวันนี้จะถูกลบ`,'เปลี่ยนและลบงาน'))return;for(const i of x.ids)setQ(i,d,0);const r=rec(ui.pid,k,true);r.mt=r.mt.filter(t=>+t.d!==d)}
 const r=rec(ui.pid,k,true);if(s===defSt(k,d))delete r.st[d];else r.st[d]=s;save();show()};
const flow=(action,q={})=>run(async()=>{const pid=ui.pid,k=ym(),x=pid+'|'+k;try{await settle();const r=await api(action,{pid,ym:k,ver:meta(pid,k).ver,...q});S.meta[x]=r.meta}catch(e){if(e.data){S.rec[x]=e.data.rec;S.meta[x]=e.data.meta}show();throw e}show()});
let cfT={};
const conf=(key,data,q={})=>{clearTimeout(cfT[key]);saved='';cfT[key]=setTimeout(()=>run(async()=>{busy=busy||'conf';bar();try{await api('confSave',{key,data,...q});saved='บันทึกการตั้งค่าแล้ว'}finally{if(busy==='conf')busy='';bar()}}),900)};
const saveActs=()=>conf('acts',{ov:S.ov,add:S.add}),saveSet=()=>conf('set',S.set);
const putUser=u=>{const i=S.users.findIndex(x=>x.id===u.id);if(i<0)S.users.push(u);else S.users[i]=u;if(u.id===me.id)me=u;people()};
const readRow=el=>Object.fromEntries([...el.querySelectorAll('[data-f]')].map(i=>[i.dataset.f,i.type==='checkbox'?i.checked:i.dataset.f==='g'?+i.value:i.value]));
const temp=(u,pw)=>dlg(`<p>แจ้งรหัสนี้ให้ ${esc(u.name)} รหัสจะไม่แสดงอีก</p><p>ชื่อผู้ใช้ <b>${esc(u.username)}</b>\nรหัสผ่านชั่วคราว <b class="big">${esc(pw)}</b></p>`,'จดแล้ว ปิด',false);
/* ---------- เหตุการณ์ ---------- */
$('#selP').onchange=e=>{ui.pid=e.target.value;show()};$('#selM').onchange=e=>{ui.m=+e.target.value;show()};$('#selY').onchange=e=>{ui.y=+e.target.value;show()};
$('#out').onclick=()=>run(async()=>{try{await settle()}catch(e){if(!await ask('ข้อมูลล่าสุดยังไม่ได้บันทึก ออกจากระบบเลยหรือไม่','ออกโดยไม่บันทึก'))return}signOut()});
document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t||!me)return;const D=t.dataset;
 if(D.tab){ui.tab=D.tab;show();scrollTo(0,0)}
 else if('retry'in D)show();
 else if('reload'in D){await run(settle);loaded.clear();show()}
 else if('open'in D){ui.pid=t.closest('tr').dataset.pid;ui.tab='sum';show();scrollTo(0,0)}
 else if('submit'in D){const b=checks(ui.pid,ym()).filter(x=>x.l==='bad');if(await ask((b.length?'ยังมีข้อที่ไม่ผ่านเกณฑ์\n'+b.map(x=>x.t+': '+x.x).join('\n')+'\n\n':'')+`ส่งตรวจเดือน${MN[ui.m-1]} ${ui.y+543} แล้วจะแก้ไม่ได้จนกว่าจะดึงกลับหรือถูกส่งกลับ`,'ส่งตรวจ'))flow('submit')}
 else if('recall'in D)flow('recall');
 else if(D.review==='approve'){if(await ask(`รับรอง P4P ของ ${P(ui.pid).name} เดือน${MN[ui.m-1]} ${ui.y+543}`,'รับรอง'))flow('review',{result:'approve'})}
 else if(D.review==='return'){const n=await askText('สิ่งที่ต้องแก้','ส่งกลับ');if(n!==null)flow('review',{result:'return',note:n})}
 else if(D.day){ui.d=+D.day;const sc=$('#strip').scrollLeft;show();$('#strip').scrollLeft=sc}
 else if(D.st)setSt(D.st);
 else if(D.go){const n=ui.d+ +D.go;if(n>=1&&n<=dim(ym())){ui.d=n;show()}}
 else if(D.sec){ui.sec=D.sec;ui.q='';$('#left').innerHTML=left();lock()}
 else if('pin'in D){const id=t.closest('.row').dataset.id,p=[...pins()],i=p.indexOf(id);i<0?p.push(id):p.splice(i,1);savePins(p);$('#list').innerHTML=list();lock()}
 else if(D.s){const inp=t.closest('.row').querySelector('[data-q]'),v=Math.max(0,(parseFloat(inp.value)||0)+ +D.s);inp.value=v||'';inp.dispatchEvent(new Event('input',{bubbles:true}))}
 else if('clear'in D){if(await ask(`ล้างงานทั้งหมดของวันที่ ${ui.d}`,'ล้างงาน')){for(const i of calc(ui.pid,ym()).days[ui.d].ids)setQ(i,ui.d,0);show()}}
 else if('mtadd'in D){rec(ui.pid,ym(),true).mt.push({d:ui.d,t:'',a:'',b:''});save();$('#side').innerHTML=side();[...document.querySelectorAll('[data-mt] [data-f=t]')].pop()?.focus()}
 else if('mtdel'in D){rec(ui.pid,ym(),true).mt.splice(+t.closest('[data-mt]').dataset.mt,1);save();$('#side').innerHTML=side()}
 else if('print'in D){$('#print').innerHTML=docHTML();$('#print').hidden=false;const old=document.title;document.title=`P4P ${ui.doc==='one'?P(ui.pid).name:ui.doc==='pay'?'เบิกจ่าย':'ทุกคน'} ${MN[ui.m-1]} ${ui.y+543}`;window.print();document.title=old;$('#print').hidden=true}
 else if('csv'in D)csv();
 else if('usave'in D){const tr=t.closest('tr'),id=tr.dataset.u;t.disabled=true;await run(async()=>{const r=await api('userSave',{user:{id,...readRow(tr)}});putUser(r.user);t.textContent='บันทึกแล้ว';head()});t.disabled=false}
 else if('ureset'in D){const u=S.users.find(x=>x.id===t.closest('tr').dataset.u);if(await ask(`รีเซ็ตรหัสผ่านของ ${u.name} เครื่องที่เข้าอยู่จะถูกออกจากระบบ`,'รีเซ็ต'))run(async()=>{const r=await api('userReset',{id:u.id});putUser(r.user);show();await temp(r.user,r.temp)})}
 else if('hadd'in D){const v=$('#hd').value;if(v&&!S.set.hol.includes(v)){S.set.hol.push(v);saveSet();show()}}
 else if(D.hdel){S.set.hol=S.set.hol.filter(h=>h!==D.hdel);saveSet();show()}
 else if('aadd'in D){S.add.push({id:'x'+Date.now().toString(36),s:'X',g:'',n:'กิจกรรมใหม่',u:'ครั้ง',k:'time',t:10,w:1});build();saveActs();$('#alist').innerHTML=alist('')}
});
const csv=()=>{const k=ym(),ps=ui.doc==='one'?[P(ui.pid)]:S.people,q=x=>{x=String(x??'');if(/^[=+\-@]/.test(x)&&isNaN(x))x="'"+x;return'"'+x.replace(/"/g,'""')+'"'},R=[];for(const p of ps){const c=calc(p.id,k),r=rec(p.id,k),m=mult(p.id);R.push(['ชื่อ',p.name,'ตำแหน่ง',p.pos,'เดือน',MN[ui.m-1]+' '+(ui.y+543)],['กิจกรรม','หน่วย','เวลา','น้ำหนัก','แต้ม',...c.L.map(x=>x.d),'รวม','แต้มรวม']);for(const a of acts)if(c.tot[a.id])R.push([full(a),a.u,a.t??'เหมา',a.w??1,n0(pts(a,m)*1000)/1000,...c.L.map(x=>r.c[a.id]?.[x.d]??''),c.tot[a.id].q,n0(c.tot[a.id].p)]);R.push(['เวลารวม/วัน','','','','',...c.L.map(x=>x.min||''),'',n0(c.min)],['แต้มรวม/วัน','','','','',...c.L.map(x=>x.pts?n0(x.pts):''),'',n0(c.pts)],[])}dl(`P4P_${k}.csv`,'﻿'+R.map(x=>x.map(q).join(',')).join('\r\n'),'text/csv')};
document.addEventListener('input',e=>{const t=e.target;if(!me)return;
 if(t.id==='q'){ui.q=t.value;$('#list').innerHTML=list();lock()}
 else if(t.id==='aq')$('#alist').innerHTML=alist(t.value);
 else if('q'in t.dataset){const row=t.closest('.row'),a=A[row.dataset.id],v=setQ(a.id,ui.d,t.value);row.classList.toggle('has',v>0);row.querySelector('.out').innerHTML=out(a,v,mult(ui.pid));tick()}
 else if(t.dataset.g){setQ(t.dataset.g,+t.dataset.d,t.value);$('#gf').innerHTML=gfoot();t.closest('tr').lastElementChild.textContent=f0(calc(ui.pid,ym()).tot[t.dataset.g]?.q||0)}
 else if(t.closest('[data-mt]')){rec(ui.pid,ym(),true).mt[+t.closest('[data-mt]').dataset.mt][t.dataset.f]=t.value;save()}
 else if(t.dataset.set){S.set[t.dataset.set]=t.value;saveSet()}
 else if(t.id==='rate'||t.dataset.adm){const p=S.pay[ym()]??={rate:'',adm:{}};if(t.id==='rate')p.rate=t.value;else p.adm[t.dataset.adm]=t.value;conf('pay',p,{ym:ym()});$('#paper').innerHTML=docHTML()}
});
document.addEventListener('change',e=>{const t=e.target;if(!me)return;
 if(t.id==='doc'){ui.doc=t.value;show()}else if(t.id==='all'){ui.all=t.checked;show()}
 else if(t.closest('[data-mt]'))setTimeout(()=>{if($('#side')&&!$('#side').contains(document.activeElement))$('#side').innerHTML=side()},50);
 else if(t.closest('tr[data-a]')){const id=t.closest('tr').dataset.a,f=t.dataset.f,v='twp'.includes(f)?Math.max(0,parseFloat(t.value)||0):t.value.trim(),c=S.add.find(a=>a.id===id),o=c||(S.ov[id]??={});o[f]=v;if(f==='k'){const b=A[id];if(v==='min')o.t=1;if(v==='time'&&b.t==null)o.t=10;if((v==='time'||v==='min')&&b.w==null)o.w=1;if(v==='flat'&&b.p==null)o.p=1}build();saveActs();if(f==='k')$('#alist').innerHTML=alist($('#aq').value)}
});
document.addEventListener('keydown',e=>{const t=e.target;if(t.dataset?.g){const mv={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0],Enter:[1,0]}[e.key];if(mv){let r=+t.dataset.r,d=+t.dataset.d,n=null;for(let i=0;i<31&&!n;i++){r+=mv[0];d+=mv[1];if(d<1||d>31||r<0)break;n=document.querySelector(`[data-r="${r}"][data-d="${d}"]`)}if(n){e.preventDefault();n.focus();n.select()}}}
 else if('q'in(t.dataset||{})&&e.key==='Enter'){const L=[...document.querySelectorAll('[data-q]')],n=L[L.indexOf(t)+1];if(n){n.focus();n.select()}}});
document.addEventListener('submit',async e=>{const f=e.target;if(f.method==='dialog')return;e.preventDefault();const b=f.querySelector('button.pri');b.disabled=true;
 if(f.id==='loginF'){const u=$('#u').value,p=$('#p').value;$('#authE').innerHTML='';try{const r=await api('login',{username:u,password:p});token=r.token;me=r.me;if(me.must)mustChange(p);else await enter()}catch(x){$('#authE').innerHTML=`<div class="msg bad">${esc(x.message)}</div>`}}
 else if(f.id==='pwF'){const a=$('#pw1').value,er=m=>$('#pwE').innerHTML=`<div class="msg bad">${esc(m)}</div>`;if(a!==$('#pw2').value)er('รหัสผ่านใหม่สองช่องไม่ตรงกัน');else try{const first=!!pwOld,r=await api('changePw',{old:first?pwOld:$('#pw0').value,pw:a});token=r.token;me=r.me;pwOld='';store('p4p_token',token);if(first)await enter();else{f.reset();$('#pwE').innerHTML='<div class="msg ok">เปลี่ยนรหัสผ่านแล้ว</div>'}}catch(x){er(x.message)}}
 else if(f.id==='addU')await run(async()=>{const r=await api('userSave',{user:{...readRow(f),p4p:true}});putUser(r.user);show();await temp(r.user,r.temp)});
 b.disabled=false});
/* ---------- เริ่มทำงาน ---------- */
let pwOld='';
const loginView=()=>{$('#app').hidden=true;$('#auth').hidden=false;const m=store('p4p_msg');store('p4p_msg',null);
 $('#auth').innerHTML='<h1>กรอกภาระงาน P4P</h1>'+(API?`<form id="loginF"><div class="fld"><label for="u">ชื่อผู้ใช้</label><input id="u" autocomplete="username" autocapitalize="none" required></div><div class="fld"><label for="p">รหัสผ่าน</label><input id="p" type="password" autocomplete="current-password" required></div><div id="authE" role="alert">${m?`<div class="msg warn">${esc(m)}</div>`:''}</div><button class="pri">เข้าสู่ระบบ</button></form><p class="mut sm" style="margin-top:14px">ลืมรหัสผ่าน ให้แอดมินรีเซ็ตให้</p>`:'<div class="msg warn">ยังไม่ได้เชื่อมกับ Google Sheet ให้ใส่ URL ของ Apps Script ในไฟล์ config.js ตามคู่มือใน README</div>');$('#u')?.focus()};
const mustChange=p=>{pwOld=p;$('#auth').innerHTML=`<h1>ตั้งรหัสผ่านใหม่</h1><p>รหัสที่ใช้เข้าเป็นรหัสชั่วคราว ตั้งรหัสของคุณก่อนเริ่มใช้งาน</p>${pwForm(true)}`;$('#pw1').focus()};
const enter=async()=>{const r=await api('boot');me=r.me;store('p4p_token',token);S.users=r.users;S.set={...DEFSET,...r.set};S.ov=r.acts.ov||{};S.add=r.acts.add||[];build();people();ui.tab=admin()?'over':'day';$('#auth').hidden=true;$('#auth').innerHTML='';$('#app').hidden=false;show()};
let last=Date.now();for(const ev of['pointerdown','keydown'])addEventListener(ev,()=>{last=Date.now()},true);
setInterval(async()=>{if(me&&token&&Date.now()-last>30*60000){try{await settle()}catch(e){return}signOut('ไม่ได้ใช้งาน 30 นาที ระบบออกให้อัตโนมัติ')}},30000);
addEventListener('beforeunload',e=>{if(token&&(dirty.size||busy))e.preventDefault()});
token=store('p4p_token')||'';
if(token&&API){$('#auth').innerHTML='<p>กำลังโหลด…</p>';enter().catch(e=>{if(e.code==='auth')return;token='';me=null;loginView();$('#authE')&&($('#authE').innerHTML=`<div class="msg bad">${esc(e.message)}</div>`)})}else loginView();

}

// Public social metadata only. Never use a service-role key or fetch an arbitrary image URL.
const DB='https://jkwlsfkuxaelqjqrirdd.supabase.co';
const KEY='sb_publishable_3p5Jio7t415Lv75rjEVFCg_rlG3ryfJ';
const BRAND='https://pjlite.vercel.app/pjlite-icon-512.png';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const systems={ordemParanormal:'Ordem Paranormal',dragonbane:'Dragonbane',dnd5e:'D&D 5.5e',fabula:'Fábula Última',fabulaUltima:'Fábula Última',cyberpunkRed:'Cyberpunk RED','3det':'3D&T Victory',somdas6:'O Som das Seis',rotaZero:'Rota Zero',skyfall:'Skyfall RPG',tormenta20:'Tormenta20',Livre:'Sistema livre'};
const clean=(v,n=160)=>typeof v==='string'?Array.from(v.replace(/[\x00-\x1f\x7f]/g,' ').trim()).slice(0,n).join(''):'';
export const escapeHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const validRequest=(kind,token)=>['campanha','ficha'].includes(kind)&&typeof token==='string'&&UUID.test(token);
function dataImage(value){
 if(typeof value!=='string'||value.length>2000000)return null;
 const m=/^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/=]+)$/i.exec(value);
 if(!m)return null;
 const bytes=Buffer.from(m[2],'base64'),type=m[1].toLowerCase();
 const valid=type==='png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):type==='jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:type==='webp'?bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP':/^GIF8[79]a$/.test(bytes.toString('ascii',0,6));
 return valid?{type:'image/'+type,bytes}:null;
}
function httpsImage(value){try{if(typeof value!=='string'||value.length>2048)return '';const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}}
export function previewFields(kind,data){
 if(!data||typeof data!=='object')return null;
 const campaign=kind==='campanha',v=data.meta?.visual||{};
 const candidates=campaign?[data.image]:[data.publicPreviewImage,v.portrait,data.bio?.imagem,data.bio?.foto,data.imagem,data.retrato,data.portrait,data.bio?.portrait,data.identity?.portrait,v.token];
 const image=candidates.find(x=>dataImage(x)||httpsImage(x))||'';
 const name=campaign?clean(data.name):[data.bio?.nome,data.nome,data.name,data.identity?.name,data.identity?.nome].map(x=>clean(x)).find(Boolean);
 const sys=clean(data.system,70),system=Object.hasOwn(systems,sys)?systems[sys]:sys||'RPG';
 return {name:name||(campaign?'Campanha sem nome':'Ficha sem nome'),system,image};
}
export function previewHtml({kind,token,origin,fields}){
 const campaign=kind==='campanha';
 const title=fields?fields.name+' · '+fields.system:campaign?'Convite de campanha · PJ Lite':'Ficha compartilhada · PJ Lite';
 const description=fields?(campaign?'Convite de campanha':'Ficha de personagem / RPG')+' · '+fields.system+' · PJ Lite':'Abra o link no PJ Lite.';
 const canonical=origin+'/compartilhar/'+kind+'/'+token;
 const image=fields?.image?(dataImage(fields.image)?origin+'/api/share-preview?kind='+kind+'&token='+token+'&image=1':httpsImage(fields.image)||BRAND):BRAND;
 const destination=campaign?'/campanhas':'/?ficha='+token;
 const meta=(property,content)=>'<meta property="'+property+'" content="'+escapeHtml(content)+'">';
 const tw=(name,content)=>'<meta name="'+name+'" content="'+escapeHtml(content)+'">';
 // Hash is kept entirely in the browser. It is never returned by the database or embedded in server metadata.
 const script=campaign?"const a=document.getElementById('open');const h=location.hash;const p=new URLSearchParams(h.slice(1));if(/^[a-z0-9_-]{1,40}$/i.test(p.get('convite')||'')){a.href='/campanhas'+h;location.replace(a.href);}":'location.replace('+JSON.stringify(destination)+');';
 return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer"><title>'+escapeHtml(title)+'</title>'+meta('og:type','website')+meta('og:site_name','PJ Lite')+meta('og:title',title)+meta('og:description',description)+meta('og:image',image)+meta('og:image:alt',fields?.name||'PJ Lite')+meta('og:url',canonical)+meta('og:locale','pt_BR')+tw('twitter:card',campaign?'summary_large_image':'summary')+tw('twitter:title',title)+tw('twitter:description',description)+tw('twitter:image',image)+'</head><body style="background:#101820;color:#e7edf3;font:16px system-ui;padding:2rem"><h1>'+escapeHtml(title)+'</h1><p>'+escapeHtml(description)+'</p><a style="color:#9fe2ca" id="open" href="'+escapeHtml(destination)+'">Abrir no PJ Lite</a><script>'+script+'</script></body></html>';
}
async function readPreview(kind,token){
 const rpc=kind==='campanha'?'pjlite_read_campaign_preview':'pjlite_read_sheet_link';
 const r=await fetch(DB+'/rest/v1/rpc/'+rpc,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({p_token:token}),signal:AbortSignal.timeout(6000),cache:'no-store'});
 if(!r.ok)throw Error('Preview lookup failed');
 return previewFields(kind,await r.json());
}
function requestOrigin(req){const host=String(req.headers.host||'').toLowerCase();return /^[a-z0-9-]+\.vercel\.app$/.test(host)?'https://'+host:'https://pjlite.vercel.app'}
export default async function handler(req,res){
 const kind=req.query?.kind,token=req.query?.token,image=req.query?.image==='1';
 res.setHeader('Cache-Control','private, no-store, max-age=0');res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
 if(!['GET','HEAD'].includes(req.method)){res.setHeader('Allow','GET, HEAD');return res.status(405).end()}
 if(!validRequest(kind,token))return res.status(404).end('Link inválido.');
 let fields=null,failed=false;try{fields=await readPreview(kind,token)}catch{failed=true}
 if(image){const img=dataImage(fields?.image);if(!img)return res.status(failed?503:404).end();res.setHeader('Content-Type',img.type);res.setHeader('Content-Length',String(img.bytes.length));return res.status(200).end(req.method==='HEAD'?undefined:img.bytes)}
 res.setHeader('Content-Type','text/html; charset=utf-8');
 // Even an unavailable preview can open the old app route so its normal invite/expiry handling stays in place.
 return res.status(200).end(req.method==='HEAD'?undefined:previewHtml({kind,token,origin:requestOrigin(req),fields}));
}

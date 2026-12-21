const fs=require('fs');const path=require('path');
const banners={noon:'/assets/images/banners/noon-1797827232022.jpg',shein:'/assets/images/banners/shein-1797827279564.jpg',namshi:'/assets/images/banners/namshi-1797827347125.jpg'};
let stores=[];try{const d=JSON.parse(fs.readFileSync('data/stores.json','utf8'));stores=Array.isArray(d)?d:(d.stores||Object.values(d));}catch(e){}
let codes=[];try{const d=JSON.parse(fs.readFileSync('data/coupons.json','utf8'));const arr=Array.isArray(d)?d:(d.coupons||d.offers||[]);codes=[...new Set(arr.map(c=>c.code).filter(c=>c&&c.length>2))];}catch(e){}
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function hideCodes(html){return html.split(/(<[^>]+>)/g).map(part=>{if(part.startsWith('<'))return part;let t=part;for(const c of codes){t=t.replace(new RegExp('\\b'+esc(c)+'\\b','gi'),'the code');}return t;}).join('');}
let changed=0;
for(const file of fs.readdirSync('.').filter(f=>f.endsWith('.html'))){let html=fs.readFileSync(file,'utf8');const orig=html;html=hideCodes(html);
const slug=file.replace(/-(coupons|coupon-codes|promo-codes|review|offers)?\.html$/,'');
const store=stores.find(s=>{const ss=(s.slug||s.id||'').toLowerCase();return ss&&file.toLowerCase().startsWith(ss);});
const name=(store&&(store.name||store.title))||slug.replace(/-/g,' ');
const img=banners[slug]||(store&&(store.banner||store.image||store.logo||store.logoUrl||store.imageUrl));
if(img&&!html.includes('pna-content-banner')){const fig='<figure class="pna-content-banner"><img src="'+img+'" alt="عروض وكوبونات خصم '+name+' في السعودية" loading="lazy" style="width:100%;height:auto;border-radius:12px"></figure>';
if(/<\/h1>/i.test(html))html=html.replace(/<\/h1>/i,'</h1>'+fig);else if(/<main[^>]*>/i.test(html))html=html.replace(/<main[^>]*>/i,m=>m+fig);}
if(html!==orig){fs.writeFileSync(file,html);changed++;}}
console.log('Updated HTML files:',changed,'codes hidden:',codes.length);

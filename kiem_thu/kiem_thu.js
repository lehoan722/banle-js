const assert=require('node:assert/strict'),{phanTich,moPhong}=require('../scripts/can_doi_ton_kho_v3.js'),data=require('./mau_tong_hop.json');
for(const [m,d] of Object.entries(data)){const p=phanTich(d);console.log(m,'tồn',p.tong,'lệch cache',p.lechCache.length,'gợi ý',p.goiY.map(g=>g.ma).join(','));for(const [i,g] of p.goiY.entries())if(g.preview.length)assert.equal(moPhong(p,[i]).errors.length,0);}
let p=phanTich(data['3162-GMG.DEN']);assert.equal(p.lechCache.length,2);assert.equal(p.tong,8);assert(p.blocked);assert(!p.goiY.some(g=>g.preview.length));
p=phanTich(data['32011-QNI']);assert.equal(p.lechCache.length,2);assert(p.blocked);assert(!p.goiY.some(g=>g.preview.length));
p=phanTich(data['3802-QBHD.XANH']);assert.equal(p.tong,11);assert(p.goiY.some(g=>g.ma==='L04'&&g.noi_dung.includes('38')));assert(p.goiY.some(g=>g.ma==='L08'&&g.noi_dung.includes('44 → 40 × 2')));
p=phanTich(data['3004-NG.GID']);assert.equal(p.tong,2);assert(p.goiY.some(g=>g.ma==='L09'));assert(p.goiY.some(g=>g.ma==='L07'));
console.log('PASS: 4 mẫu tổng hợp; kiểm tra chặn cache, bảo toàn tổng tồn, đề xuất kiểm kho và trả NCC.');

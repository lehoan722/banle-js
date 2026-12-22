import crypto from 'node:crypto';
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const phone=/^0[0-9]{9}$/;
export async function theKhachNhanDien(req,db,a){
 try{if(new URL(req.headers.origin).host!==String(req.headers.host).toLowerCase()||!req.headers.origin.startsWith('https://'))throw Error();}catch{throw fail('Nguồn yêu cầu không hợp lệ.',403);}
 const op=a?.op,makh=String(a?.makh||'').trim(),ten=String(a?.tenkh||'').trim(),age=a?.tuoi==null||a.tuoi===''?null:Number(a.tuoi);
 if(!['check','confirm'].includes(op)||!phone.test(makh))throw fail('Nhập số điện thoại Việt Nam đủ 10 chữ số.');
 if(op==='confirm'&&a.xac_nhan!==true)throw fail('Vui lòng xác nhận số điện thoại.');
 if(ten.length>120||/\p{Cc}/u.test(ten)||age!==null&&(!Number.isInteger(age)||age<16||age>80))throw fail('Tên tối đa 120 ký tự; tuổi từ 16–80 hoặc để trống.');
 const key=process.env.ONLINE_CRM_SESSION_SECRET;
 if(!key||key.length<32)throw fail('Shop chưa cấu hình thẻ.',503);
 const ip=String(req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim().slice(0,100);
 const hash=s=>crypto.createHmac('sha256',key).update(s).digest('hex');
 const {data,error}=await db.rpc('online_the_khach_nhan_dien_v14',{p_makh:makh,p_ten:ten,p_tuoi:age,p_op:op,p_ip:hash('the14:ip:'+ip),p_so:hash('the14:phone:'+makh)});
 if(error){console.error('the_khach_v14',error.code);throw fail('Chưa kết nối được hệ thống thẻ. Vui lòng thử lại hoặc nhờ shop.',503);}
 if(data?.status==='limit')throw fail('Bạn đã thử nhiều lần. Vui lòng đợi 10 phút hoặc nhờ shop.',429);
 if(data?.status==='blocked')throw fail('Chưa thể tạo thẻ cho số này. Vui lòng liên hệ shop.',403);
 if(data?.status==='new')return {status:'new'};
 if(data?.status==='existing'&&op==='check')return {status:'existing'};
 if(data?.status==='ok'&&op==='confirm')return {status:'ok'};
 throw fail('Chưa thể tạo thẻ. Vui lòng kiểm tra lại thông tin.',400);
}

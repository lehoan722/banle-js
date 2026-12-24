const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function khoiPhucSecureSave(req,db,args={},auth=null){
 if(!auth)({xacThucApi:auth}=await import("./xac_thuc_api_nghiep_vu.js"));
 const a=await auth(req,db);
 if(!a.ok)throw Object.assign(new Error('Cần đăng nhập lại hoặc kiểm tra kết nối xác thực.'),{status:a.status||403});
 if(!uuid.test(args.request_id||'')||!['cs1','cs2'].includes(args.cs)||typeof args.huy!=='boolean')throw Object.assign(new Error('Yêu cầu khôi phục không hợp lệ.'),{status:400});
 if(!(a.admin||a.warehouse===args.cs))throw Object.assign(new Error('Không có quyền khôi phục ở cơ sở này.'),{status:403});
 const {data,error}=await db.rpc('rpc_secure_save_khoi_phuc_v3',{p_request_id:args.request_id,p_uid:a.user.id,p_cs:args.cs,p_huy:args.huy});
 if(error)throw Object.assign(new Error('Chưa kiểm tra được yêu cầu lưu cũ. Thử lại khi có kết nối.'),{status:503});
 if(!['busy','forbidden','committed','rejected','unknown','missing','rate','cancelled'].includes(data?.state))throw Object.assign(new Error('Trạng thái khôi phục không hợp lệ.'),{status:503});
 return data;
}

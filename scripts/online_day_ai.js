// No automatic approval. Only a manager can propose and explicitly approve generalized knowledge.
export async function dayAI({api,room,mid,message}){
 const question=prompt('Câu hỏi tổng quát để dạy AI (không nhập tên, số điện thoại, địa chỉ, mã khách, số đo riêng):','');if(!question?.trim())return;
 const answer=prompt('Câu trả lời chuẩn, không đưa giá/tồn kho tức thời hoặc dữ liệu riêng vào tri thức:','');if(!answer?.trim())return;
 if(!confirm('Xác nhận câu hỏi và câu trả lời đã loại bỏ dữ liệu cá nhân, đúng nghiệp vụ và dùng được cho khách khác?'))return;
 const rec=await api('assist_learn_chat_v33',{room,mid:String(mid??''),question,answer,confirm_general:true});if(confirm("Đã lưu bản sửa. Duyệt làm tri thức dùng chung ngay?")){await api("assist_approve_chat_v33",{id:rec.id,approve:true});return {approved:true};}return {approved:false};
}

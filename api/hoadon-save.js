// SECURITY FINAL API - retire unused legacy non-atomic invoice writer.
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 return res.status(410).json({ok:false,code:'LEGACY_INVOICE_API_DISABLED',message:'Su dung Secure Save hien tai. API luu hoa don cu da ngung.'});
}

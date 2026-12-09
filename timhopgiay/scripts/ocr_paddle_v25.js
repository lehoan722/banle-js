// PaddleOCR official browser SDK; OpenCV and ONNX Runtime are managed internally.
let instance;
export async function getOCR(){
  if(instance) return instance;
  const {PaddleOCR}=await import('https://cdn.jsdelivr.net/npm/@paddleocr/paddleocr-js@0.4.2/+esm');
  instance=await PaddleOCR.create({lang:'ch',ocrVersion:'PP-OCRv5',textDetectionBatchSize:1,textRecognitionBatchSize:2,ortOptions:{backend:'wasm',numThreads:1}});
  return instance;
}
export async function releaseOCR(){const old=instance;instance=null;if(old)await old.dispose();}
export async function readOCR(canvas){const ocr=await getOCR();const [r]=await ocr.predict(canvas,{textDetLimitSideLen:1280,textDetLimitType:'max',textRecScoreThresh:0.15});if(!r||!Array.isArray(r.items))throw Error('PaddleOCR trả dữ liệu không hợp lệ');return r.items;}

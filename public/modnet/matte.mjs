import * as ort from "./ort.wasm.min.mjs";
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL("./", import.meta.url).href;
self.onmessage = async ({data:{pixels,w,h}}) => {
  try {
    const n = w*h;
    const rgb = new Float32Array(3*n);
    for(let i=0;i<n;i++) for(let c=0;c<3;c++)
      rgb[c*n+i] = pixels[i*4+c]/127.5-1;
    const session = await ort.InferenceSession.create("/modnet/portrait.onnx", {executionProviders:["wasm"]});
    const input = new ort.Tensor("float32",rgb,[1,3,h,w]);
    const outputs = await session.run({[session.inputNames[0]]:input});
    const alpha = outputs[session.outputNames[0]].data;
    if(alpha.length!==n || !alpha.some(a=>a>0.5)) throw Error("Subjek tidak terdeteksi");
    self.postMessage({alpha});
  } catch(error) { self.postMessage({error:String(error)}); }
};

// 剖切工作件：把当前工件（顶点与三角面）和剖切状态写入一份可交接的二进制文件。
// 文件由 3 份内容相同的副本顺序拼接，每份占 stride 字节且 stride ≥ 4096，
// 因此长度不变时，任意一段不超过 4,096 个连续字节的覆盖最多波及两份副本，
// 总有一份完好，可以还原出同一工件和切位。截短或结构不符则整体判定未打开。
const MAGIC=[0x53,0x45,0x43,0x57,0x4F,0x52,0x4B,0x31]; // 'SECWORK1'
const VERSION=1, COPIES=3, HEADER=76, MIN_STRIDE=4096, MAX_COUNT=80000, MAX_SIZE=9_000_000;
export const WORK_FILE_NAME='workpiece.secwork';
export const WORK_FILE_PATTERN=/\.secwork$/i;
export const WORK_FILE_NOT_OPENED='这份工作件未打开：文件不完整或已损坏。';

const crcTable=(()=>{
  const table=new Uint32Array(256);
  for(let n=0;n<256;n++) {
    let c=n;
    for(let k=0;k<8;k++) c=c&1?0xEDB88320^(c>>>1):c>>>1;
    table[n]=c>>>0;
  }
  return table;
})();
// 同一趟遍历同时算出 CRC-32 与 FNV-1a，两处校验一致才采信该副本。
function checksums(bytes,start,end) {
  let crc=0xFFFFFFFF, fnv=0x811C9DC5;
  for(let index=start;index<end;index++) {
    const byte=bytes[index];
    crc=crcTable[(crc^byte)&0xFF]^(crc>>>8);
    fnv=Math.imul(fnv^byte,0x01000193);
  }
  return [(crc^0xFFFFFFFF)>>>0,fnv>>>0];
}

// settings: {axis, slider, invert, yaw, pitch}，均按点击保存时生效的值原样写入。
export function encodeWorkFile({vertices,faces},settings) {
  const N=vertices.length, M=faces.length;
  if(N>MAX_COUNT||M>MAX_COUNT) throw new Error('工件超出工作件格式上限。');
  const content=HEADER+24*N+12*M, stride=Math.max(MIN_STRIDE,content);
  const file=new Uint8Array(COPIES*stride), view=new DataView(file.buffer);
  file.set(MAGIC,0);
  view.setUint32(8,VERSION,true);
  view.setUint32(24,stride,true);
  view.setUint32(28,N,true);
  view.setUint32(32,M,true);
  view.setFloat64(36,settings.axis,true);
  view.setFloat64(44,settings.slider,true);
  view.setFloat64(52,settings.invert,true);
  view.setFloat64(60,settings.yaw,true);
  view.setFloat64(68,settings.pitch,true);
  let offset=HEADER;
  for(const vertex of vertices) {
    view.setFloat64(offset,vertex[0],true); view.setFloat64(offset+8,vertex[1],true); view.setFloat64(offset+16,vertex[2],true);
    offset+=24;
  }
  for(const face of faces) {
    view.setUint32(offset,face[0],true); view.setUint32(offset+4,face[1],true); view.setUint32(offset+8,face[2],true);
    offset+=12;
  }
  const [crc,fnv]=checksums(file,24,content);
  view.setUint32(16,crc,true); view.setUint32(20,fnv,true);
  for(let copy=1;copy<COPIES;copy++) file.set(file.subarray(0,content),copy*stride);
  for(let copy=0;copy<COPIES;copy++) view.setUint32(copy*stride+12,copy,true);
  return file;
}

function readCopy(bytes,view,base,stride,index) {
  for(const [offset,byte] of MAGIC.entries()) if(bytes[base+offset]!==byte) return null;
  if(view.getUint32(base+8,true)!==VERSION) return null;
  if(view.getUint32(base+12,true)!==index) return null;
  if(view.getUint32(base+24,true)!==stride) return null;
  const N=view.getUint32(base+28,true), M=view.getUint32(base+32,true);
  if(N<3||N>MAX_COUNT||M<1||M>MAX_COUNT) return null;
  const content=HEADER+24*N+12*M;
  if(content>stride) return null;
  const [crc,fnv]=checksums(bytes,base+24,base+content);
  if(view.getUint32(base+16,true)!==crc||view.getUint32(base+20,true)!==fnv) return null;
  const axis=view.getFloat64(base+36,true), slider=view.getFloat64(base+44,true), invert=view.getFloat64(base+52,true);
  const yaw=view.getFloat64(base+60,true), pitch=view.getFloat64(base+68,true);
  if(![axis,slider,invert,yaw,pitch].every(Number.isFinite)) return null;
  if(axis!==0&&axis!==1&&axis!==2) return null;
  if(slider<0||slider>1000) return null;
  if(invert!==0&&invert!==1) return null;
  if(yaw<-180||yaw>180||pitch<-89||pitch>89) return null;
  const vertices=new Array(N);
  let offset=base+HEADER;
  for(let index=0;index<N;index++,offset+=24) {
    const x=view.getFloat64(offset,true), y=view.getFloat64(offset+8,true), z=view.getFloat64(offset+16,true);
    if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z)) return null;
    vertices[index]=[x,y,z];
  }
  const faces=new Array(M);
  for(let index=0;index<M;index++,offset+=12) {
    const a=view.getUint32(offset,true), b=view.getUint32(offset+4,true), c=view.getUint32(offset+8,true);
    if(a>=N||b>=N||c>=N||a===b||b===c||a===c) return null;
    faces[index]=[a,b,c];
  }
  return {mesh:{vertices,faces},settings:{axis,slider,invert,yaw,pitch}};
}

export function decodeWorkFile(bytes) {
  if(bytes.length>MAX_SIZE||bytes.length<COPIES*MIN_STRIDE||bytes.length%COPIES!==0) throw new Error(WORK_FILE_NOT_OPENED);
  const stride=bytes.length/COPIES;
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  for(let copy=0;copy<COPIES;copy++) {
    const restored=readCopy(bytes,view,copy*stride,stride,copy);
    if(restored) return restored;
  }
  throw new Error(WORK_FILE_NOT_OPENED);
}

// 按扩展名识别，同时容忍改名：长度符合三副本结构且任一副本起点带魔数也视为工作件。
export function looksLikeWorkFile(name,bytes) {
  if(WORK_FILE_PATTERN.test(name)) return true;
  if(bytes.length>=COPIES*MIN_STRIDE&&bytes.length%COPIES===0) {
    const stride=bytes.length/COPIES;
    for(let copy=0;copy<COPIES;copy++) {
      if(MAGIC.every((byte,offset)=>bytes[copy*stride+offset]===byte)) return true;
    }
  }
  return false;
}

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inflateSync, deflateSync } from "node:zlib";

const root = path.dirname(fileURLToPath(import.meta.url));
const png = fs.readFileSync(path.join(root, "task-girl.png"));
const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
if (width !== 736 || height !== 736 || png[24] !== 8 || png[25] !== 2 || png[28]) throw Error("Unexpected source image format");
const chunks = [];
for (let pos = 8; pos < png.length;) {
  const size = png.readUInt32BE(pos), type = png.toString("ascii", pos + 4, pos + 8);
  if (type === "IDAT") chunks.push(png.subarray(pos + 8, pos + 8 + size));
  pos += size + 12;
}
const raw = inflateSync(Buffer.concat(chunks)), stride = width * 3;
const pixels = Buffer.alloc(stride * height);
const paeth = (a,b,c) => { const p=a+b-c, pa=Math.abs(p-a), pb=Math.abs(p-b), pc=Math.abs(p-c); return pa<=pb && pa<=pc ? a : pb<=pc ? b : c; };
for (let y=0; y<height; y++) {
  const filter=raw[y*(stride+1)];
  for (let x=0; x<stride; x++) {
    const a=x>=3?pixels[y*stride+x-3]:0, b=y?pixels[(y-1)*stride+x]:0;
    const c=y && x>=3?pixels[(y-1)*stride+x-3]:0;
    pixels[y*stride+x]=(raw[y*(stride+1)+1+x]+[0,a,b,Math.floor((a+b)/2),paeth(a,b,c)][filter]) & 255;
  }
}

// Trace the person and laptop in the supplied 736px illustration.
const curves = [
  [298,120,320,111,340,115], [356,116,369,126,373,141], [395,149,416,167,430,187],
  [446,205,453,230,451,253], [455,273,450,293,439,308], [433,315,427,317,423,318],
  [426,330,436,344,446,357], [461,375,471,391,478,409], [522,409,581,407,625,408],
  [633,408,635,414,631,424], [616,464,596,520,582,555], [578,565,571,568,559,568],
  [482,572,399,572,324,570], [304,568,288,561,278,551], [266,541,255,534,244,532],
  [218,538,201,539,199,532], [202,519,199,507,190,500], [177,493,168,491,158,493],
  [157,480,163,456,173,437],
  [185,409,204,390,230,370], [246,354,264,341,282,335], [291,323,294,310,291,302],
  [280,301,277,291,278,279], [280,265,284,257,286,248], [279,234,279,218,286,201],
  [289,191,296,184,301,179], [292,172,290,160,294,149], [290,136,290,127,298,120],
];
const points=[[298,120]]; let [sx,sy]=points[0];
for (const [a,b,c,d,x,y] of curves) {
  for (let k=1;k<=20;k++) { const t=k/20,u=1-t; points.push([u**3*sx+3*u*u*t*a+3*u*t*t*c+t**3*x,u**3*sy+3*u*u*t*b+3*u*t*t*d+t**3*y]); }
  sx=x; sy=y;
}
const alpha = new Float32Array(width*height);
for (let y=0;y<height;y++) for (let sub=0;sub<4;sub++) {
  const yy=y+(sub+.5)/4, xs=[];
  for (let i=1;i<points.length;i++) {
    const [x1,y1]=points[i-1], [x2,y2]=points[i];
    if ((y1<=yy && y2>yy)||(y2<=yy && y1>yy)) xs.push(x1+(yy-y1)*(x2-x1)/(y2-y1));
  }
  xs.sort((a,b)=>a-b);
  for (let i=0;i+1<xs.length;i+=2) for (let x=Math.max(0,Math.floor(xs[i]));x<Math.min(width,Math.ceil(xs[i+1]));x++) {
    alpha[y*width+x]+=Math.max(0,Math.min(x+1,xs[i+1])-Math.max(x,xs[i]))/4;
  }
}

// Remove pale backdrop pixels connected to the outside of the traced shape.
const seen=new Uint8Array(width*height), queue=new Int32Array(width*height);
let first=0,last=0;
for(let i=0;i<alpha.length;i++) if(alpha[i]<.01) {seen[i]=1;queue[last++]=i;}
while(first<last) {
  const i=queue[first++], x=i%width, y=Math.floor(i/width);
  for(const j of [x>0?i-1:-1,x<width-1?i+1:-1,y>0?i-width:-1,y<height-1?i+width:-1]) {
    if(j<0 || seen[j]) continue;
    const r=pixels[j*3],g=pixels[j*3+1],b=pixels[j*3+2];
    if(Math.min(r,g,b)>190 && Math.max(r,g,b)-Math.min(r,g,b)<32 && r>205 && g>200) {
      seen[j]=1; alpha[j]=0; queue[last++]=j;
    }
  }
}
const crop={x:145,y:110,width:495,height:468};
const out=Buffer.alloc((crop.width*4+1)*crop.height);
for (let y=0;y<crop.height;y++) for (let x=0;x<crop.width;x++) {
  const source=(y+crop.y)*width+x+crop.x, i=source*3, j=y*(crop.width*4+1)+1+x*4;
  const opacity=Math.round(255*alpha[source]);
  if (opacity) pixels.copy(out,j,i,i+3);
  out[j+3]=opacity;
}
const crcTable=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++) n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function chunk(type,data) {
  const name=Buffer.from(type), block=Buffer.concat([name,data]); let crc=0xffffffff;
  for (const byte of block) crc=crcTable[(crc^byte)&255]^(crc>>>8);
  const result=Buffer.alloc(data.length+12); result.writeUInt32BE(data.length); block.copy(result,4); result.writeUInt32BE((crc^0xffffffff)>>>0,data.length+8); return result;
}
const header=Buffer.alloc(13); header.writeUInt32BE(crop.width); header.writeUInt32BE(crop.height,4); header[8]=8; header[9]=6;
fs.writeFileSync(path.join(root,"task-girl-cutout.png"),Buffer.concat([png.subarray(0,8),chunk("IHDR",header),chunk("IDAT",deflateSync(out)),chunk("IEND",Buffer.alloc(0))]));

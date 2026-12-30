import mark from "./assets/nexus-mark.png";

export default function NexusMark() {
  const mask = `url("${mark}")`;
  return <span aria-hidden="true" style={{
    display: "block", width: "100%", height: "100%", backgroundColor: "currentColor",
    maskImage: mask, WebkitMaskImage: mask, maskSize: "contain", WebkitMaskSize: "contain",
    maskRepeat: "no-repeat", WebkitMaskRepeat: "no-repeat",
    maskPosition: "center", WebkitMaskPosition: "center",
  }} />;
}

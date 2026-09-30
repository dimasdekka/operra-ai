import type { Caption } from "@remotion/captions";
import { useCurrentFrame } from "remotion";
export const Subtitles = ({ captions }: { captions: Caption[] }) => {
  const ms = (useCurrentFrame() / 30) * 1000;
  const c = captions.find((x) => ms >= x.startMs && ms < x.endMs);
  return c ? (
    <div
      style={{
        position: "absolute",
        left: "50%",
        width: "max-content",
        maxWidth: 1500,
        translate: "-50% 0",
        bottom: 3,
        textAlign: "center",
        fontSize: 26,
        color: "#f6f7f2",
        background: "#182219ed",
        borderRadius: 12,
        padding: "10px 22px",
        boxShadow: "0 4px 20px #0002",
      }}
    >
      {c.text}
    </div>
  ) : null;
};

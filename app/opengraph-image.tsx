import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "ChalkIn — Offline attendance for Nigerian universities";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#F8F6F2",
          color: "#25232B",
          padding: 48,
          textAlign: "center",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 104,
            fontWeight: 900,
            letterSpacing: "-0.06em",
            lineHeight: 1,
          }}
        >
          <span style={{ color: "#FF725E" }}>C</span>
          <span>halkIn</span>
        </div>
        <div
          style={{
            width: 440,
            height: 8,
            marginTop: 14,
            borderRadius: 999,
            background: "#FF725E",
          }}
        />
        <div style={{ fontSize: 30, color: "#6B6670", marginTop: 30 }}>
          Offline attendance for Nigerian universities
        </div>
      </div>
    ),
    { ...size },
  );
}

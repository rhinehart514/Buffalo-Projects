import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
export const alt = "More to work with. Buffalo Projects early access.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default async function Image() {
  const notebook = await readFile(
    path.join(process.cwd(), "public/images/early-access/notebook.png"),
  );
  return new ImageResponse(
    <div
      style={{
        background: "#faf9f6",
        width: "100%",
        height: "100%",
        display: "flex",
        padding: "64px",
        color: "#202624",
        alignItems: "center",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", width: "58%" }}>
        <div style={{ fontSize: 24, marginBottom: 52 }}>Buffalo Projects</div>
        <div
          style={{
            fontSize: 88,
            lineHeight: 1.04,
            letterSpacing: -5,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <span>More to</span>
          <span>work with.</span>
        </div>
        <div
          style={{
            fontSize: 24,
            lineHeight: 1.4,
            marginTop: 32,
            color: "#5a6562",
          }}
        >
          Lightcast data. Local possibilities.
        </div>
        <div style={{ fontSize: 18, marginTop: 24 }}>
          Early access for organizations
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: "42%",
          alignItems: "center",
          justifyContent: "center",
          background: "#ffffff",
          borderRadius: 48,
          padding: 24,
        }}
      >
        <div style={{ fontSize: 28, marginBottom: 24 }}>
          Come try it with us.
        </div>
        <img
          src={`data:image/png;base64,${notebook.toString("base64")}`}
          width={360}
          height={240}
        />
      </div>
    </div>,
    size,
  );
}

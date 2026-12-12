import { describe, expect, it } from "vitest";

import { readRange } from "@/lib/byte-range";
import { videoResponse } from "@/lib/site-video.server";

describe("readRange", () => {
  it("sends the whole file without a header, or with one it doesn't read", () => {
    expect(readRange(null, 100)).toBeNull();
    expect(readRange("", 100)).toBeNull();
    expect(readRange("bytes=-", 100)).toBeNull();
    expect(readRange("bytes=0-1,5-6", 100)).toBeNull();
    expect(readRange("items=0-1", 100)).toBeNull();
  });

  it("reads the probe Safari sends first", () => {
    expect(readRange("bytes=0-1", 100)).toEqual({ start: 0, end: 1 });
  });

  it("reads open and suffix ranges, clipped to the file", () => {
    expect(readRange("bytes=40-", 100)).toEqual({ start: 40, end: 99 });
    expect(readRange("bytes=90-500", 100)).toEqual({ start: 90, end: 99 });
    expect(readRange("bytes=-10", 100)).toEqual({ start: 90, end: 99 });
    expect(readRange("bytes=-500", 100)).toEqual({ start: 0, end: 99 });
  });

  it("refuses ranges outside the file", () => {
    expect(readRange("bytes=100-", 100)).toBe("unsatisfiable");
    expect(readRange("bytes=50-10", 100)).toBe("unsatisfiable");
    expect(readRange("bytes=-0", 100)).toBe("unsatisfiable");
  });
});

describe("videoResponse", () => {
  const bytes = new Uint8Array(Array.from({ length: 100 }, (_, i) => i)).buffer;

  it("answers a range with 206 and just those bytes", async () => {
    const res = videoResponse(bytes, "bytes=10-19", "GET");
    expect(res.status).toBe(206);
    expect(res.headers.get("content-range")).toBe("bytes 10-19/100");
    expect(res.headers.get("content-length")).toBe("10");
    expect(res.headers.get("content-type")).toBe("video/mp4");
    expect([...new Uint8Array(await res.arrayBuffer())]).toEqual([
      10, 11, 12, 13, 14, 15, 16, 17, 18, 19,
    ]);
  });

  it("sends the whole file with 200 and says ranges work", async () => {
    const res = videoResponse(bytes, null, "GET");
    expect(res.status).toBe(200);
    expect(res.headers.get("accept-ranges")).toBe("bytes");
    expect((await res.arrayBuffer()).byteLength).toBe(100);
  });

  it("answers 416 outside the file, and no body for HEAD", async () => {
    const bad = videoResponse(bytes, "bytes=200-", "GET");
    expect(bad.status).toBe(416);
    expect(bad.headers.get("content-range")).toBe("bytes */100");
    const head = videoResponse(bytes, null, "HEAD");
    expect(head.headers.get("content-length")).toBe("100");
    expect(await head.text()).toBe("");
  });
});

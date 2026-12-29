export default {
  async fetch(request, env) {
    return handleMediaRange(request, env);
  },
};

async function handleMediaRange(request, env) {
  const method = request.method;
  if (method !== "GET" && method !== "HEAD") {
    return env.ASSETS.fetch(request);
  }

  const url = new URL(request.url);
  if (!url.pathname.toLowerCase().endsWith(".mp4")) {
    return env.ASSETS.fetch(request);
  }

  const rangeHeader = request.headers.get("Range");

  // 无 Range 请求：直接走 ASSETS（保留 304 协商缓存），只补充 Accept-Ranges: bytes
  if (!rangeHeader) {
    const assetRes = await env.ASSETS.fetch(request);
    if (!assetRes.ok && assetRes.status !== 304) {
      return assetRes;
    }
    const headers = new Headers(assetRes.headers);
    headers.set("Accept-Ranges", "bytes");
    if (!headers.get("Content-Type") && assetRes.ok) {
      headers.set("Content-Type", "video/mp4");
    }
    const noBody = method === "HEAD" || assetRes.status === 304;
    return new Response(noBody ? null : assetRes.body, {
      status: assetRes.status,
      headers,
    });
  }

  // 有 Range 请求：用干净的 GET 取回完整文件，再手动切片返回 206
  const assetReq = new Request(url.toString(), {
    method: "GET",
    headers: { Accept: "*/*" },
  });
  const assetRes = await env.ASSETS.fetch(assetReq);

  if (!assetRes.ok) {
    return assetRes;
  }

  const headers = new Headers(assetRes.headers);
  headers.set("Accept-Ranges", "bytes");
  if (!headers.get("Content-Type")) {
    headers.set("Content-Type", "video/mp4");
  }

  // 若底层已原生返回 206，直接补头透传
  if (assetRes.status === 206) {
    return new Response(method === "HEAD" ? null : assetRes.body, {
      status: 206,
      headers,
    });
  }

  // 仅处理标准单段字节范围：bytes=0-1023 / bytes=1024- / bytes=-500
  const m = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
  if (!m || (!m[1] && !m[2])) {
    return new Response(method === "HEAD" ? null : assetRes.body, {
      status: 200,
      headers,
    });
  }

  const buf = await assetRes.arrayBuffer();
  const total = buf.byteLength;

  let start;
  let end;
  if (!m[1]) {
    const suffix = parseInt(m[2], 10);
    if (!Number.isFinite(suffix) || suffix <= 0) {
      return new Response(null, {
        status: 416,
        headers: {
          "Content-Range": `bytes */${total}`,
          "Accept-Ranges": "bytes",
        },
      });
    }
    start = Math.max(total - suffix, 0);
    end = total - 1;
  } else {
    start = parseInt(m[1], 10);
    end = m[2] ? parseInt(m[2], 10) : total - 1;
    if (end >= total) end = total - 1;
  }

  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= total || start > end) {
    return new Response(null, {
      status: 416,
      headers: {
        "Content-Range": `bytes */${total}`,
        "Accept-Ranges": "bytes",
      },
    });
  }

  const chunk = buf.slice(start, end + 1);
  headers.delete("Content-Encoding");
  headers.set("Content-Range", `bytes ${start}-${end}/${total}`);
  headers.set("Content-Length", String(chunk.byteLength));

  return new Response(method === "HEAD" ? null : chunk, {
    status: 206,
    headers,
  });
}

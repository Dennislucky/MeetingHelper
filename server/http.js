import { frontendOrigin } from "./config.js";

export function sendJson(response, data, status = 200) {
  response.writeHead(status, {
    "Access-Control-Allow-Origin": frontendOrigin,
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Content-Type": "application/json; charset=utf-8",
  });
  response.end(JSON.stringify(data, null, 2));
}

export function sendEmpty(response, status = 204) {
  response.writeHead(status, {
    "Access-Control-Allow-Origin": frontendOrigin,
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  });
  response.end();
}

export function readJsonBody(request, limit = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let raw = "";
    request.on("data", (chunk) => {
      raw += chunk;
      if (Buffer.byteLength(raw) > limit) {
        reject(new Error("请求体过大"));
        request.destroy();
      }
    });
    request.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("JSON 解析失败"));
      }
    });
    request.on("error", reject);
  });
}

export async function readMultipartBody(request, limit = 512 * 1024 * 1024) {
  const contentType = request.headers["content-type"] || "";
  const boundaryMatch = contentType.match(/boundary=([^;]+)/i);
  if (!boundaryMatch) {
    throw new Error("缺少 multipart boundary");
  }

  const boundary = boundaryMatch[1].trim().replace(/^"|"$/g, "");
  const raw = await readBufferBody(request, limit);
  return parseMultipartBuffer(raw, boundary);
}

function readBufferBody(request, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;

    request.on("data", (chunk) => {
      chunks.push(chunk);
      total += chunk.length;
      if (total > limit) {
        reject(new Error("请求体过大"));
        request.destroy();
      }
    });

    request.on("end", () => {
      resolve(Buffer.concat(chunks));
    });

    request.on("error", reject);
  });
}

function parseMultipartBuffer(buffer, boundary) {
  const delimiter = Buffer.from(`--${boundary}`);
  const closingDelimiter = Buffer.from(`--${boundary}--`);
  const parts = [];
  let cursor = 0;

  while (cursor < buffer.length) {
    let boundaryIndex = buffer.indexOf(delimiter, cursor);
    if (boundaryIndex === -1) {
      break;
    }

    if (buffer.indexOf(closingDelimiter, boundaryIndex) === boundaryIndex) {
      break;
    }

    let partStart = boundaryIndex + delimiter.length;
    if (buffer[partStart] === 13 && buffer[partStart + 1] === 10) {
      partStart += 2;
    }

    const nextBoundaryIndex = buffer.indexOf(delimiter, partStart);
    if (nextBoundaryIndex === -1) {
      break;
    }

    let partBuffer = buffer.subarray(partStart, nextBoundaryIndex);
    if (partBuffer[partBuffer.length - 2] === 13 && partBuffer[partBuffer.length - 1] === 10) {
      partBuffer = partBuffer.subarray(0, partBuffer.length - 2);
    }

    const headerEndIndex = partBuffer.indexOf(Buffer.from("\r\n\r\n"));
    if (headerEndIndex !== -1) {
      const headerText = partBuffer.subarray(0, headerEndIndex).toString("utf-8");
      const content = partBuffer.subarray(headerEndIndex + 4);
      parts.push(parseMultipartPart(headerText, content));
    }

    cursor = nextBoundaryIndex;
  }

  return parts;
}

function parseMultipartPart(headerText, content) {
  const headers = {};
  for (const line of headerText.split("\r\n")) {
    const separatorIndex = line.indexOf(":");
    if (separatorIndex === -1) {
      continue;
    }
    const name = line.slice(0, separatorIndex).trim().toLowerCase();
    headers[name] = line.slice(separatorIndex + 1).trim();
  }

  const disposition = headers["content-disposition"] || "";
  const nameMatch = disposition.match(/name="([^"]+)"/i);
  const filenameMatch = disposition.match(/filename="([^"]*)"/i);

  return {
    name: nameMatch?.[1] || "",
    filename: filenameMatch?.[1] || "",
    contentType: headers["content-type"] || "application/octet-stream",
    data: content,
  };
}
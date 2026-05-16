import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const rootDir = normalize(__dirname);
const port = Number(process.env.FRONTEND_PORT || 5173);
const apiBaseUrl = process.env.API_BASE_URL || "http://localhost:3000";

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

createServer(async (request, response) => {
  try {
    const url = new URL(request.url || "/", `http://${request.headers.host}`);
    const safePath = url.pathname === "/" ? "/index.html" : url.pathname;
    const filePath = normalize(join(rootDir, safePath));

    if (!filePath.startsWith(rootDir)) {
      response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Forbidden");
      return;
    }

    let file = await readFile(filePath);
    if (extname(filePath) === ".html") {
      file = Buffer.from(
        file.toString().replace(
          'apiBaseUrl: "http://localhost:3000"',
          `apiBaseUrl: ${JSON.stringify(apiBaseUrl)}`,
        ),
        "utf-8",
      );
    }
    response.writeHead(200, {
      "Content-Type": mimeTypes[extname(filePath)] || "application/octet-stream",
    });
    response.end(file);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
  }
}).listen(port, () => {
  console.log(`Meeting assistant frontend is running at http://localhost:${port}`);
});
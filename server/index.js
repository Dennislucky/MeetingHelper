import { createServer } from "node:http";
import { port } from "./config.js";
import { handleApiRequest } from "./routes/apiRouter.js";
import { sendJson } from "./http.js";

const server = createServer(async (request, response) => {
  try {
    await handleApiRequest(request, response);
  } catch (error) {
    const message = error.message || "Server error";
    const status =
      message === "请求体过大"
        ? 413
        : message === "JSON 解析失败"
          ? 400
          : 500;
    sendJson(response, { error: message }, status);
  }
});

server.listen(port, () => {
  console.log(`Meeting assistant API is running at http://localhost:${port}`);
});

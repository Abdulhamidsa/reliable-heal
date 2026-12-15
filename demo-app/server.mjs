import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, extname, isAbsolute, relative, resolve } from "node:path";

const root = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 4173);
const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};

const server = createServer(async (request, response) => {
  try {
    const pathname = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`).pathname;
    const requested = pathname === "/" ? "index.html" : pathname.slice(1);
    const filePath = resolve(root, requested);
    const fileRelativeToRoot = relative(root, filePath);

    if (fileRelativeToRoot.startsWith("..") || isAbsolute(fileRelativeToRoot)) {
      response.writeHead(403);
      response.end("Forbidden");
      return;
    }

    const contents = await readFile(filePath);
    response.writeHead(200, {
      "Content-Type": contentTypes[extname(filePath)] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    response.end(contents);
  } catch {
    response.writeHead(404);
    response.end("Not found");
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Demo app running at http://127.0.0.1:${port}`);
});

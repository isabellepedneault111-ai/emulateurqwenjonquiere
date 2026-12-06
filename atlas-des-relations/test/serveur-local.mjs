// Serveur de développement : sert public/ et la fonction (stockage simulé en mémoire)
import { register } from "node:module";
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
register("./loader.mjs", import.meta.url);
const { default: fonction } = await import("../netlify/functions/atlas.mjs");
const racine = new URL("../public/", import.meta.url).pathname;
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css" };
http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/api/atlas") {
    const corps = await new Promise((ok) => { let d = ""; req.on("data", (c) => (d += c)); req.on("end", () => ok(d)); });
    const r = await fonction(new Request(url, { method: req.method, body: req.method === "POST" ? corps : undefined }));
    res.writeHead(r.status, { "content-type": r.headers.get("content-type") }); return res.end(await r.text());
  }
  try {
    const f = join(racine, url.pathname === "/" ? "index.html" : url.pathname);
    res.writeHead(200, { "content-type": types[extname(f)] || "application/octet-stream" }); res.end(await readFile(f));
  } catch { res.writeHead(404); res.end("introuvable"); }
}).listen(process.env.PORT || 8888, () => console.log("Atlas local : http://localhost:" + (process.env.PORT || 8888)));

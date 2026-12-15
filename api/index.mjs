import { createRequestHandler } from "../server-unified.mjs";

let handlerPromise;

export default async function vercel(req, res) {
  handlerPromise ??= createRequestHandler();
  const handler = await handlerPromise;
  return handler(req, res);
}

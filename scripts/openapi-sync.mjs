#!/usr/bin/env node
/**
 * Replaces openapi/connekt-api.json, which the API reference is generated from (`pnpm openapi:sync <path or URL>`).
 *
 *   pnpm openapi:sync ../connekt-database/backend/openapi/connekt-api.json
 *   pnpm openapi:sync https://api.letsconnekt.com/api/public/v1/openapi.json
 */
import fs from "node:fs";
import path from "node:path";

const TARGET = path.resolve(import.meta.dirname, "..", "openapi", "connekt-api.json");
const METHODS = ["get", "post", "put", "patch", "delete"];

async function read(source) {
  if (!/^https?:\/\//.test(source)) return fs.readFileSync(path.resolve(source), "utf8");
  const response = await fetch(source);
  if (!response.ok) throw new Error(`${source} answered with HTTP ${response.status}`);
  return response.text();
}

/** The operations of a valid spec, as "GET /path". Throws when the document can't be published. */
function operationsOf(document) {
  if (!/^3\.[12]\./.test(document?.openapi ?? "")) throw new Error("not an OpenAPI 3.1 or 3.2 document");
  const operations = Object.entries(document.paths ?? {}).flatMap(([route, item]) => METHODS.filter((method) => item[method]).map((method) => ({ label: `${method.toUpperCase()} ${route}`, ...item[method] })));
  if (operations.length === 0) throw new Error("the document has no operations");

  // page URLs come from the tag and the operation id
  const incomplete = operations.filter((operation) => !operation.operationId || !operation.tags?.length);
  if (incomplete.length) throw new Error(`no operationId or tag: ${incomplete.map((operation) => operation.label).join(", ")}`);
  return operations.map((operation) => operation.label);
}

const source = process.argv[2];
if (!source) {
  console.error("Usage: pnpm openapi:sync <path or URL of the OpenAPI document>");
  process.exit(1);
}

try {
  const document = JSON.parse(await read(source));
  const next = operationsOf(document);
  const previous = fs.existsSync(TARGET) ? operationsOf(JSON.parse(fs.readFileSync(TARGET, "utf8"))) : [];

  fs.mkdirSync(path.dirname(TARGET), { recursive: true });
  fs.writeFileSync(TARGET, `${JSON.stringify(document, null, 2)}\n`);

  for (const label of next.filter((label) => !previous.includes(label))) console.log(`+ ${label}`);
  for (const label of previous.filter((label) => !next.includes(label))) console.log(`- ${label}`);
  console.log(`${next.length} operations in openapi/connekt-api.json`);

  const messages = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "..", "messages", "en.json"), "utf8"));
  const untranslated = (document.tags ?? []).map((tag) => tag.name).filter((name) => !(`${name}(API reference group)` in messages));
  if (untranslated.length) console.warn(`Add these groups to messages/en.json as "<name>(API reference group)" and translate them: ${untranslated.join(", ")}`);
} catch (error) {
  console.error(`Could not update the API reference: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
}

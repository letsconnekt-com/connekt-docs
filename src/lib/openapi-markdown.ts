import type { ApiPageData } from "./openapi";
import { resolveSchema, type JsonSchema, type Operation, type SpecDocument } from "./openapi-document";

/** Objects nested deeper than this are named but not expanded, which also ends recursive schemas. */
const MAX_DEPTH = 5;

/**
 * Markdown form of an endpoint page, for llms-full.txt, `.md` URLs and Ask AI: one operation with its fields written out.
 * Labels are English, as the spec is.
 */
export function operationMarkdown(data: ApiPageData, links: { authentication: string; errors: string }): string {
  const document = data.getSchema().bundled as SpecDocument;
  const { path, method } = data.operation;
  const operation: Operation | undefined = document.paths?.[path]?.[method];
  if (!operation) return "";

  const url = `${document.servers?.[0]?.url ?? ""}${path}`;
  const out = [`\`${method.toUpperCase()} ${url}\``, operation.description ?? "", `Send your API key as a bearer token: \`Authorization: Bearer <key>\`. See [Authentication](${links.authentication}).`];

  for (const [location, title] of [
    ["path", "Path parameters"],
    ["query", "Query parameters"],
    ["header", "Headers"],
  ]) {
    const parameters = operation.parameters?.filter((parameter) => parameter.in === location) ?? [];
    if (parameters.length === 0) continue;
    out.push(`## ${title}`, parameters.map((p) => field(document, p.name, { ...p.schema, description: p.description ?? p.schema?.description }, p.required ?? false, 0)).join("\n"));
  }

  for (const [mediaType, content] of Object.entries(operation.requestBody?.content ?? {})) {
    out.push(`## Request body (\`${mediaType}\`)`, body(document, content.schema));
    if (content.example !== undefined) out.push(`Example:\n\n\`\`\`json\n${JSON.stringify(content.example, null, 2)}\n\`\`\``);
  }

  const errors: string[] = [];
  for (const [status, response] of Object.entries(operation.responses ?? {})) {
    if (Number(status) >= 400) {
      errors.push(`- \`${status}\`: ${response.description ?? ""}`);
      continue;
    }
    const content = Object.entries(response.content ?? {})[0];
    out.push(`## Response \`${status}\`${content ? ` (\`${content[0]}\`)` : ""}`, content ? body(document, content[1].schema) : (response.description ?? ""));
  }
  if (errors.length > 0) out.push("## Errors", errors.join("\n"), `Every error has the same shape. See [Requests and errors](${links.errors}).`);

  return out.filter(Boolean).join("\n\n");
}

function body(document: SpecDocument, schema: JsonSchema = {}): string {
  const resolved = resolveSchema(document, schema);
  return children(document, resolved, 0) || `Type: ${typeLabel(document, resolved)}`;
}

function field(document: SpecDocument, name: string, schema: JsonSchema, required: boolean, depth: number): string {
  const resolved = resolveSchema(document, schema);
  const details = [typeLabel(document, resolved), ...(required ? ["required"] : []), ...constraints(resolved)].join(", ");
  const description = resolved.description ? `: ${resolved.description.replace(/\s+/g, " ")}` : "";
  const nested = children(document, resolved, depth + 1);
  return `${"  ".repeat(depth)}- \`${name}\` (${details})${description}${nested ? `\n${nested}` : ""}`;
}

/** The fields inside an object, an array of objects or a union with an object, one list item each. */
function children(document: SpecDocument, schema: JsonSchema, depth: number): string {
  if (depth > MAX_DEPTH) return "";
  if (schema.properties) {
    return Object.entries(schema.properties)
      .map(([name, property]) => field(document, name, property, schema.required?.includes(name) ?? false, depth))
      .join("\n");
  }
  if (schema.items) return children(document, resolveSchema(document, schema.items), depth);
  return (schema.allOf ?? schema.anyOf ?? schema.oneOf ?? [])
    .map((variant) => children(document, resolveSchema(document, variant), depth))
    .filter(Boolean)
    .join("\n");
}

function typeLabel(document: SpecDocument, schema: JsonSchema): string {
  const resolved = resolveSchema(document, schema);
  if (resolved.enum) return resolved.enum.map((value) => `\`${String(value)}\``).join(" | ");
  if (resolved.const !== undefined) return `\`${String(resolved.const)}\``;
  if (resolved.items) return `array of ${typeLabel(document, resolved.items)}${isNullable(resolved) ? " | null" : ""}`;

  const variants = resolved.anyOf ?? resolved.oneOf;
  if (variants) return [...new Set(variants.map((variant) => typeLabel(document, variant)))].join(" | ");

  const types = (Array.isArray(resolved.type) ? resolved.type : [resolved.type ?? (resolved.properties || resolved.allOf ? "object" : "any")]).join(" | ");
  return resolved.format ? `${types}, ${resolved.format}` : types;
}

const isNullable = (schema: JsonSchema) => Array.isArray(schema.type) && schema.type.includes("null");

function constraints(schema: JsonSchema): string[] {
  const range = (label: string, min?: number, max?: number) => {
    // zod writes the safe-integer bounds on every integer, they say nothing
    const low = min !== undefined && Math.abs(min) < Number.MAX_SAFE_INTEGER ? min : undefined;
    const high = max !== undefined && Math.abs(max) < Number.MAX_SAFE_INTEGER ? max : undefined;
    if (low !== undefined && high !== undefined) return [`${label}${low} to ${high}`];
    if (low !== undefined) return [`${label}at least ${low}`];
    return high !== undefined ? [`${label}at most ${high}`] : [];
  };

  return [
    ...range("", schema.minimum, schema.maximum),
    ...range("length ", schema.minLength, schema.maxLength),
    ...range("items ", schema.minItems, schema.maxItems),
    ...(schema.default !== undefined ? [`default \`${JSON.stringify(schema.default)}\``] : []),
  ];
}

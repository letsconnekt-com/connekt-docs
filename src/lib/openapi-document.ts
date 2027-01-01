/**
 * Helpers over the bundled OpenAPI document. The types cover only what Connekt's generator writes
 * (OpenAPI 3.1, inline parameters, schemas in `components.schemas`).
 */

export const httpMethods = ["get", "post", "put", "patch", "delete"] as const;

export type JsonSchema = {
  $ref?: string;
  type?: string | string[];
  description?: string;
  format?: string;
  enum?: unknown[];
  const?: unknown;
  default?: unknown;
  example?: unknown;
  examples?: unknown[];
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  minItems?: number;
  maxItems?: number;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  additionalProperties?: JsonSchema | boolean;
  anyOf?: JsonSchema[];
  oneOf?: JsonSchema[];
  allOf?: JsonSchema[];
};

export type Parameter = { name: string; in: string; required?: boolean; description?: string; schema?: JsonSchema };
export type MediaType = { schema?: JsonSchema; example?: unknown; examples?: Record<string, unknown> };

export type Operation = {
  operationId?: string;
  summary?: string;
  description?: string;
  tags?: string[];
  parameters?: Parameter[];
  requestBody?: { required?: boolean; content?: Record<string, MediaType> };
  responses?: Record<string, { description?: string; content?: Record<string, MediaType> }>;
};

export type SpecDocument = {
  servers?: { url: string }[];
  components?: { schemas?: Record<string, JsonSchema> };
  paths?: Record<string, Record<string, Operation>>;
};

const SCHEMA_REF = "#/components/schemas/";

/** Follows a `$ref`, keeping a description written next to it. */
export function resolveSchema(document: SpecDocument, schema: JsonSchema): JsonSchema {
  if (!schema.$ref) return schema;
  const target = document.components?.schemas?.[schema.$ref.slice(SCHEMA_REF.length)];
  if (!target) return schema;
  return { ...resolveSchema(document, target), ...(schema.description ? { description: schema.description } : {}) };
}

/** Component names a JSON value refers to, followed through other components. */
function collectSchemaNames(document: SpecDocument, value: unknown, names = new Set<string>()): Set<string> {
  for (const [, name] of JSON.stringify(value ?? null).matchAll(/"\$ref":"#\/components\/schemas\/([^"]+)"/g)) {
    if (names.has(name)) continue;
    names.add(name);
    collectSchemaNames(document, document.components?.schemas?.[name], names);
  }
  return names;
}

/** The document cut down to one operation and the schemas it uses. */
export function operationDocument<T extends object>(source: T, path: string, method: string): T {
  const document = source as SpecDocument;
  const operation = document.paths?.[path]?.[method];
  const names = collectSchemaNames(document, operation);

  return {
    ...source,
    tags: undefined,
    paths: { [path]: { [method]: operation } },
    components: {
      ...document.components,
      schemas: Object.fromEntries(Object.entries(document.components?.schemas ?? {}).filter(([name]) => names.has(name))),
    },
  };
}

/** The first paragraph of a Markdown description, as plain text. */
export function firstParagraph(markdown?: string): string | undefined {
  const text = markdown?.split(/\n\s*\n/)[0].replace(/\*\*|`/g, "").replace(/\s+/g, " ").trim();
  return text || undefined;
}

/**
 * An example body with one field, for requests where every field is optional: code samples only include required fields,
 * and an empty body is rejected. `undefined` when the schema has required fields.
 */
export function optionalBodyExample(document: SpecDocument, schema: JsonSchema): Record<string, unknown> | undefined {
  const { properties = {}, required = [] } = resolveSchema(document, schema);
  if (required.length > 0) return undefined;

  for (const [name, property] of Object.entries(properties)) {
    const value = sampleValue(document, property);
    if (value !== undefined) return { [name]: value };
  }
  return undefined;
}

function sampleValue(document: SpecDocument, schema: JsonSchema): unknown {
  const resolved = resolveSchema(document, schema);
  const known = resolved.example ?? resolved.examples?.[0] ?? resolved.default ?? resolved.const ?? resolved.enum?.find((item) => item !== null);
  if (known !== undefined && known !== null) return known;

  const type = Array.isArray(resolved.type) ? resolved.type.find((item) => item !== "null") : resolved.type;
  if (type === "string") {
    if (resolved.format === "uuid") return "497f6eca-6276-4993-bfeb-53cbbbba6f08";
    if (resolved.format === "date-time") return "2026-01-31T09:00:00Z";
    if (resolved.format === "date") return "2026-01-31";
    if (resolved.format === "email") return "user@example.com";
    if (resolved.format === "uri") return "https://example.com";
    return "string";
  }
  if (type === "boolean") return true;
  if (type === "number" || type === "integer") return resolved.minimum ?? 0;
  for (const variant of resolved.anyOf ?? resolved.oneOf ?? []) {
    const value = sampleValue(document, variant);
    if (value !== undefined) return value;
  }
  return undefined;
}

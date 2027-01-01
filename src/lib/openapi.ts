import { createOpenAPI, type OpenAPIPageData } from "fumadocs-openapi/server";
import type { MetaData, StaticSource, VirtualFile } from "fumadocs-core/source";
import type { Document } from "fumadocs-openapi";
import spec from "../../openapi/connekt-api.json";
import { DEFAULT_LANGUAGE, LANGUAGES } from "./i18n";
import { firstParagraph, httpMethods, operationDocument, optionalBodyExample, type Operation, type SpecDocument } from "./openapi-document";
import { getT } from "./translations";

// The endpoint pages of the API reference are generated from `openapi/connekt-api.json` (`pnpm openapi:sync` updates it):
// one page per operation, one sidebar folder per tag. Nothing here is specific to an endpoint.

/** `(endpoints)` groups the files without adding a URL segment: `/api-reference/candidates/list-candidates` */
const BASE_DIR = "api-reference/(endpoints)";

const slugify = (name: string) =>
  name
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .toLowerCase();

/** The spec with its operations in tag order (the sidebar follows the order of operations). */
function prepareDocument(): Document {
  const document = structuredClone(spec) as unknown as Document;
  const tagOrder = new Map((document.tags ?? []).map((tag, index) => [tag.name, index]));
  const position = (item: unknown) => {
    const operation = httpMethods.map((method) => (item as Record<string, Operation | undefined>)[method]).find(Boolean);
    return tagOrder.get(operation?.tags?.[0] ?? "") ?? tagOrder.size;
  };

  // the scheme's description lists every scope, which is too much to repeat on each page: operations name the one they need
  for (const scheme of Object.values(document.components?.securitySchemes ?? {})) {
    if ("description" in scheme) scheme.description = scheme.description?.split(" Available scopes:")[0];
  }

  dropNoise(document);

  // `sort` is stable, so operations keep the order of the file within a tag
  document.paths = Object.fromEntries(Object.entries(document.paths ?? {}).sort(([, a], [, b]) => position(a) - position(b)));
  for (const item of Object.values(document.paths)) {
    for (const method of httpMethods) {
      const content = (item as Record<string, Operation | undefined>)[method]?.requestBody?.content?.["application/json"];
      // code samples only show required fields, which leaves an empty body when every field is optional
      if (content?.schema && content.example === undefined && !content.examples) {
        const example = optionalBodyExample(document as SpecDocument, content.schema);
        if (example !== undefined) content.example = example;
      }
    }
  }
  return document;
}

export const openapi = createOpenAPI({ input: { connekt: prepareDocument } });

export type ApiPageData = OpenAPIPageData & { operation: { method: string; path: string } };
type ApiFile = VirtualFile<{ metaData: MetaData; pageData: ApiPageData }>;

/** The generated pages, each with only its own part of the spec, so a page never ships the whole document. */
export async function apiReferenceSource(): Promise<StaticSource<{ metaData: MetaData; pageData: ApiPageData }>> {
  const { files } = await openapi.staticSource({
    baseDir: BASE_DIR,
    per: "operation",
    groupBy: "tag",
    meta: true,
    slugify,
    name: (output) => slugify((output.type === "operation" && operationIdOf(output.item)) || output.info.title),
  });
  const { bundled } = await openapi.getSchema("connekt");

  return {
    files: files.flatMap((file): ApiFile[] => {
      if (file.type === "meta") {
        // folder names are the spec's tags, translated through messages/<lang>.json
        return LANGUAGES.map((lang) => ({
          ...file,
          locale: lang === DEFAULT_LANGUAGE ? file.locale : lang,
          data: { ...file.data, title: file.data.title && getT(lang)(file.data.title, { note: "API reference group" }) },
        }));
      }

      const props = file.data.getOpenAPIPageProps();
      const item = props.operations?.[0];
      if (!item) return [];
      const document = operationDocument(bundled, item.path, item.method);

      return [
        {
          type: "page",
          path: file.path,
          locale: file.locale,
          data: {
            ...file.data,
            // shown in metadata, search results and the page index; the page itself renders the full description
            description: summary(file.data.description) ?? `${item.method.toUpperCase()} ${item.path}`,
            operation: { method: item.method, path: item.path },
            getSchema: () => ({ id: "connekt", bundled: document }),
            getOpenAPIPageProps: () => ({ ...props, payload: { ...props.payload, bundled: document } }),
            structuredData: {
              headings: file.data.structuredData.headings,
              // lets people search by endpoint: "GET /candidates"
              contents: [...file.data.structuredData.contents, { heading: undefined, content: `${item.method.toUpperCase()} ${item.path}` }],
            },
          },
        },
      ];
    }),
  };
}

/**
 * Removes limits that only say "any integer" or repeat a string's format as a regular expression. They fill the pages, and the
 * integer limits end up as values in the example responses.
 */
function dropNoise(value: unknown): void {
  if (typeof value !== "object" || value === null) return;
  const schema = value as Record<string, unknown>;
  if (schema.minimum === Number.MIN_SAFE_INTEGER) delete schema.minimum;
  if (schema.maximum === Number.MAX_SAFE_INTEGER) delete schema.maximum;
  if (typeof schema.format === "string" && typeof schema.pattern === "string") delete schema.pattern;
  for (const child of Object.values(schema)) dropNoise(child);
}

/** The start of an operation's description. The spec adds a "Scope" paragraph to each one, which says nothing on its own. */
function summary(description?: string): string | undefined {
  const text = firstParagraph(description);
  return text?.startsWith("Scope:") ? undefined : text;
}

function operationIdOf(item: { path: string; method: string }): string | undefined {
  const pathItem = (spec.paths as Record<string, Record<string, { operationId?: string }>>)[item.path];
  return pathItem?.[item.method]?.operationId;
}

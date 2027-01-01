import { llms } from "fumadocs-core/source";
import { getMDXComponents } from "@/components/mdx";
import { source } from "./source";
import { DEFAULT_LANGUAGE, isLanguage, localizedPath } from "./i18n";
import { operationMarkdown } from "./openapi-markdown";

// kept out of `source.ts`, which is evaluated at build time and shouldn't import UI components
export const docsLlms = llms(source, {
  renderPage: async (page) => {
    const lang = isLanguage(page.locale) ? page.locale : DEFAULT_LANGUAGE;
    const heading = `# ${page.data.title} (${page.url})`;

    // one endpoint per page, never the whole spec
    if (page.type === "openapi") {
      return `${heading}\n\n${operationMarkdown(page.data, {
        authentication: localizedPath("/api-reference/authentication", lang),
        errors: localizedPath("/api-reference/requests-and-errors", lang),
      })}`;
    }

    // MDX components are page props, so the page is read again with the ones that render as Markdown
    const withComponents = source.getPage(page.slugs, { language: page.locale, props: { components: getMDXComponents(undefined, lang) } });
    const content = withComponents?.type === "docs" ? withComponents : page;

    return `${heading}\n\n${page.data.description ? `> ${page.data.description}\n\n` : ""}${await content.data.getText("processed")}`;
  },
});

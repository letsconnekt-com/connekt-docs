import { loader } from "fumadocs-core/source";
import { lucideIconsPlugin } from "fumadocs-core/source/lucide-icons";
import { docsRoute } from "./shared";
import { DEFAULT_LANGUAGE, i18n, isLanguage } from "./i18n";
import { apiReferenceSource, openapi } from "./openapi";
import { getT } from "./translations";
import { defineDocs } from "fumadocs-mdx/macro";
import { applyMdxPreset } from "fumadocs-mdx/config";
import remarkCjkFriendly from "remark-cjk-friendly/parseOnly";
import { metaSchema, pageSchema } from "fumadocs-core/source/schema";
import { z } from "zod";

const docs = defineDocs({
  dir: "content/docs",
  docs: {
    schema: pageSchema.extend({
      // shorter label shown in the sidebar, carried over from Mintlify
      sidebarTitle: z.string().optional(),
    }),
    // Fumadocs' default plugins, plus CJK-friendly emphasis: CommonMark doesn't render `の**⋯**メニュー` as bold
    // (a `**` between a CJK character and punctuation), which is common in the translated pages
    mdxOptions: applyMdxPreset({ remarkPlugins: (plugins) => [remarkCjkFriendly, ...plugins] }),
    postprocess: {
      includeProcessedMarkdown: {
        // render MDX components through their `asMarkdown()` form, see `src/lib/llms.ts`
        output: "function",
        // `## Title [#id]` markers confuse models into writing `[#id]`-style citations
        headingIds: false,
      },
    },
  },
  meta: {
    schema: metaSchema,
  },
});

// See https://fumadocs.dev/docs/headless/source-api for more info
// `page.type` is `docs` for MDX pages and `openapi` for the generated endpoint pages
export const source = loader(
  {
    docs: docs.toFumadocsSource(),
    openapi: await apiReferenceSource(),
  },
  {
    i18n,
    baseUrl: docsRoute,
    plugins: ({ typedPlugin }) => [
      lucideIconsPlugin(),
      // method badges in the sidebar
      openapi.loaderPlugin(),
      typedPlugin({
        name: "sidebar-title",
        transformPageTree: {
          file(node, filePath) {
            // link items from meta.json have no file path
            if (!filePath) return node;
            const file = this.storage.read(filePath);
            if (file?.format === "page" && "sidebarTitle" in file.data && file.data.sidebarTitle) node.name = file.data.sidebarTitle;
            return node;
          },
        },
      }),
      {
        name: "help-centre-tab",
        transformPageTree: {
          // The sidebar shows a tab per root folder. `api-reference` is one (its meta.json sets `root`), and everything else
          // becomes the Help Centre tab here, so the help pages don't have to move into a folder of their own.
          root(tree) {
            const isTab = (node: (typeof tree.children)[number]) => node.type === "folder" && Boolean(node.root);
            if (!tree.children.some(isTab)) return tree;

            const t = getT(isLanguage(this.locale) ? this.locale : DEFAULT_LANGUAGE);
            tree.children = [
              {
                type: "folder",
                $id: `${tree.$id}:help-centre`,
                root: true,
                name: t("Help Centre", { note: "sidebar tab" }),
                description: t("Guides for using Connekt", { note: "sidebar tab" }),
                children: tree.children.filter((node) => !isTab(node)),
              },
              ...tree.children.filter(isTab),
            ];
            return tree;
          },
        },
      },
    ],
  },
);

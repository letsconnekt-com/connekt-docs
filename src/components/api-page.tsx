'use client';
import { createOpenAPIPage } from 'fumadocs-openapi/ui';
import { createCodeUsageGeneratorRegistry, type CodeUsageGenerator } from 'fumadocs-openapi/requests/generators';
import { curl } from 'fumadocs-openapi/requests/generators/curl';
import { javascript } from 'fumadocs-openapi/requests/generators/javascript';
import { python } from 'fumadocs-openapi/requests/generators/python';

const codeUsages = createCodeUsageGeneratorRegistry();
codeUsages.add('curl', withPlaceholderKey(curl));
codeUsages.add('js', withPlaceholderKey(javascript));
codeUsages.add('python', withPlaceholderKey(python));

/** Without the playground there is no key to fill in, which would leave `Authorization: Bearer ` in the samples. */
function withPlaceholderKey(generator: CodeUsageGenerator): CodeUsageGenerator {
  return {
    ...generator,
    generate: (data, context) =>
      generator.generate(data.header.Authorization ? { ...data, header: { ...data.header, Authorization: { value: 'Bearer YOUR_API_KEY' } } } : data, context),
  };
}

/** Content of the endpoint pages in the API reference, see `src/lib/openapi.ts`. */
export const OpenAPIPage = createOpenAPIPage({
  codeUsages,
  // Off on purpose: requests from the playground would read and change a customer's live data. To turn it on, remove this
  // option. The API allows requests from any origin (CORS), so no proxy route is needed.
  playground: { enabled: false },
});

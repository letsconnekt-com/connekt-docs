'use client';
import { FrameworkProvider } from 'fumadocs-core/framework';
import { RootProvider as BaseProvider } from 'fumadocs-ui/provider/base';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, usePathname, useRouter } from 'next/navigation';
import type { ComponentProps } from 'react';
import { localizedPath, splitLanguagePath } from '@/lib/i18n';

/**
 * The public pathname. English pages are prerendered at `/en/...` and served without the prefix (`src/proxy.ts`), so Next.js
 * reports `/en/...` on the server. Fumadocs looks the page up in the sidebar by its public URL: without this, the server renders
 * English pages with an empty sidebar and hydration fails.
 */
function usePublicPathname(): string {
  const { lang, path } = splitLanguagePath(usePathname());
  return localizedPath(path, lang);
}

type Framework = ComponentProps<typeof FrameworkProvider>;
// Next.js requires `href`, `src` and `alt`; Fumadocs' types leave them optional but always pass them
const components = { Link: Link as Framework['Link'], Image: Image as Framework['Image'] };

/** `RootProvider` from `fumadocs-ui/provider/next`, with the public pathname. */
export function RootProvider(props: ComponentProps<typeof BaseProvider>) {
  return (
    <FrameworkProvider usePathname={usePublicPathname} useRouter={useRouter} useParams={useParams} {...components}>
      <BaseProvider {...props} />
    </FrameworkProvider>
  );
}

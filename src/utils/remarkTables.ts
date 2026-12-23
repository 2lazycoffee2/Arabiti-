import type { Processor } from 'unified';
import { gfmTable } from 'micromark-extension-gfm-table';
import { gfmTableFromMarkdown } from 'mdast-util-gfm-table';

/** Ajoute les tableaux au Markdown des leçons, et rien d'autre. `remark-gfm`
 *  apporte aussi la détection d'adresses, dont une expression régulière fait
 *  échouer la page sur les iPhone d'avant iOS 16.4. */
export function remarkTables(this: Processor) {
  const data = this.data() as {
    micromarkExtensions?: unknown[];
    fromMarkdownExtensions?: unknown[];
  };
  (data.micromarkExtensions ??= []).push(gfmTable());
  (data.fromMarkdownExtensions ??= []).push(gfmTableFromMarkdown());
}

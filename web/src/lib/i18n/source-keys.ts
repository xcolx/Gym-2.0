// The keys of the t`...` texts in the sources, for the test that every text is translated into every language (i18n.test.ts)

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import ts from "typescript";

export interface SourceKey {
  key: string;
  file: string;
  line: number;
}

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "testing" ? [] : files(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

/** The key of a t`...` text: its parts joined with %@, a % of the text doubled like in the iOS catalog */
function keyOf(template: ts.TemplateLiteral): string {
  const escape = (text: string) => text.replace(/%/g, "%%");
  if (ts.isNoSubstitutionTemplateLiteral(template)) return escape(template.text);
  return [template.head.text, ...template.templateSpans.map((span) => span.literal.text)].map(escape).join("%@");
}

export function sourceKeys(root: string): SourceKey[] {
  const keys: SourceKey[] = [];
  for (const file of files(root)) {
    const text = readFileSync(file, "utf8");
    if (!text.includes("t`")) continue;
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const visit = (node: ts.Node) => {
      if (ts.isTaggedTemplateExpression(node) && ts.isIdentifier(node.tag) && node.tag.text === "t") {
        const line = source.getLineAndCharacterOfPosition(node.getStart()).line + 1;
        keys.push({ key: keyOf(node.template), file: file.slice(root.length + 1), line });
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return keys;
}

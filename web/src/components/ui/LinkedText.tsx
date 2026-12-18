import type { ReactNode } from "react";

/**
 * A translated text with one Markdown link of the iOS texts, e.g. "I accept the [Terms of Use](https://gym2.app/tos)":
 * the link opens `href` in a new tab, so the text of a translation stays one sentence.
 */
export function LinkedText({ text, href, className }: { text: string; href: string; className?: string }): ReactNode {
  const match = /\[([^\]]+)\]\([^)]*\)/.exec(text);
  if (!match) return text;
  return (
    <>
      {text.slice(0, match.index)}
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {match[1]}
      </a>
      {text.slice(match.index + match[0].length)}
    </>
  );
}

/** A translated text with one **bold** part of the iOS texts, e.g. "We sent a link and a code to **%@**." */
export function BoldText({ text, className }: { text: string; className?: string }): ReactNode {
  const match = /\*\*(.+?)\*\*/.exec(text);
  if (!match) return text;
  return (
    <>
      {text.slice(0, match.index)}
      <strong className={className}>{match[1]}</strong>
      {text.slice(match.index + match[0].length)}
    </>
  );
}

import type { ReactNode } from "react"

const INLINE_PATTERN =
  /(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|_[^_]+_|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g

const HEADING_PATTERN = /^\s{0,3}(#{1,6})\s+(.*)$/
const UNORDERED_PATTERN = /^\s*[-*+]\s+(.*)$/
const ORDERED_PATTERN = /^\s*(\d+)[.)]\s+(.*)$/
const FENCE_PATTERN = /^\s*```/

type Block =
  | { kind: "paragraph"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "list"; ordered: boolean; start: number; items: string[] }
  | { kind: "code"; text: string }

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = []
  let index = 0
  let tokenIndex = 0

  INLINE_PATTERN.lastIndex = 0

  for (
    let match = INLINE_PATTERN.exec(text);
    match !== null;
    match = INLINE_PATTERN.exec(text)
  ) {
    const token = match[0]
    const key = `${keyPrefix}-inline-${tokenIndex++}`

    if (match.index > index) {
      nodes.push(text.slice(index, match.index))
    }

    if (token.startsWith("**") || token.startsWith("__")) {
      nodes.push(
        <strong key={key} className="font-semibold text-forest-900">
          {token.slice(2, -2)}
        </strong>
      )
    } else if (token.startsWith("`")) {
      nodes.push(
        <code
          key={key}
          className="rounded bg-forest-900/10 px-1 py-0.5 font-mono text-[12.5px]"
        >
          {token.slice(1, -1)}
        </code>
      )
    } else if (token.startsWith("[")) {
      const separator = token.indexOf("](")

      nodes.push(
        <a
          key={key}
          href={token.slice(separator + 2, -1)}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2"
        >
          {token.slice(1, separator)}
        </a>
      )
    } else {
      nodes.push(
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>
      )
    }

    index = match.index + token.length
  }

  if (index < text.length) {
    nodes.push(text.slice(index))
  }

  return nodes
}

function parseBlocks(content: string): Block[] {
  const lines = content.replace(/\r\n/g, "\n").split("\n")
  const blocks: Block[] = []
  let index = 0

  while (index < lines.length) {
    const line = lines[index]

    if (!line.trim()) {
      index += 1
      continue
    }

    if (FENCE_PATTERN.test(line)) {
      const codeLines: string[] = []
      index += 1

      while (index < lines.length && !FENCE_PATTERN.test(lines[index])) {
        codeLines.push(lines[index])
        index += 1
      }

      index += 1
      blocks.push({ kind: "code", text: codeLines.join("\n") })
      continue
    }

    const heading = HEADING_PATTERN.exec(line)

    if (heading) {
      blocks.push({ kind: "heading", text: heading[2].trim() })
      index += 1
      continue
    }

    const ordered = ORDERED_PATTERN.exec(line)
    const unordered = ordered ? null : UNORDERED_PATTERN.exec(line)

    if (ordered || unordered) {
      const isOrdered = Boolean(ordered)
      const items: string[] = []

      while (index < lines.length) {
        const next = isOrdered
          ? ORDERED_PATTERN.exec(lines[index])
          : UNORDERED_PATTERN.exec(lines[index])

        if (!next) break

        items.push((isOrdered ? next[2] : next[1]).trim())
        index += 1
      }

      blocks.push({
        kind: "list",
        ordered: isOrdered,
        start: ordered ? Number(ordered[1]) || 1 : 1,
        items,
      })
      continue
    }

    const paragraph: string[] = []

    while (index < lines.length && lines[index].trim()) {
      const current = lines[index]

      if (
        ORDERED_PATTERN.test(current) ||
        UNORDERED_PATTERN.test(current) ||
        HEADING_PATTERN.test(current) ||
        FENCE_PATTERN.test(current)
      ) {
        break
      }

      paragraph.push(current.trim())
      index += 1
    }

    blocks.push({ kind: "paragraph", text: paragraph.join(" ") })
  }

  return blocks
}

function renderBlock(block: Block, blockIndex: number): ReactNode {
  const key = `block-${blockIndex}`

  if (block.kind === "code") {
    return (
      <pre
        key={key}
        className="overflow-x-auto rounded-lg bg-forest-900/10 p-3 font-mono text-[12px] leading-[1.5]"
      >
        <code>{block.text}</code>
      </pre>
    )
  }

  if (block.kind === "heading") {
    return (
      <p
        key={key}
        className="font-heading text-[13.5px] font-semibold text-forest-900"
      >
        {renderInline(block.text, key)}
      </p>
    )
  }

  if (block.kind === "list") {
    const items = block.items.map((item, itemIndex) => (
      <li key={`${key}-item-${itemIndex}`}>
        {renderInline(item, `${key}-item-${itemIndex}`)}
      </li>
    ))

    return block.ordered ? (
      <ol
        key={key}
        start={block.start}
        className="list-decimal space-y-1 pl-4 marker:text-ink-muted"
      >
        {items}
      </ol>
    ) : (
      <ul key={key} className="list-disc space-y-1 pl-4 marker:text-ink-muted">
        {items}
      </ul>
    )
  }

  return <p key={key}>{renderInline(block.text, key)}</p>
}

/** Renders the small markdown subset the chat assistant replies with. */
function ChatText({ content }: { content: string }) {
  const blocks = parseBlocks(content)

  return <div className="flex flex-col gap-2">{blocks.map(renderBlock)}</div>
}

export { ChatText }

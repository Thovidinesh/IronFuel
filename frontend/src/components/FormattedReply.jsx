function renderInline(text) {
  // Split on **bold** and *italic* segments
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g)
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return <strong key={idx}>{token.slice(2, -2)}</strong>
    }
    if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      return <em key={idx}>{token.slice(1, -1)}</em>
    }
    return token
  })
}

export default function FormattedReply({ content }) {
  const lines = String(content || '').split(/\r?\n/)
  const blocks = []
  let listBuffer = null

  const flushList = () => {
    if (!listBuffer) return
    blocks.push(listBuffer)
    listBuffer = null
  }

  lines.forEach((rawLine) => {
    const line = rawLine.trim()

    if (!line) {
      flushList()
      return
    }

    if (/^-{3,}$/.test(line)) {
      flushList()
      blocks.push({ type: 'hr' })
      return
    }

    const headingMatch = line.match(/^#{1,4}\s+(.+)$/)
    if (headingMatch) {
      flushList()
      blocks.push({ type: 'heading', text: headingMatch[1] })
      return
    }

    const bulletMatch = line.match(/^[-*•]\s+(.+)$/)
    if (bulletMatch) {
      if (!listBuffer || listBuffer.ordered) {
        flushList()
        listBuffer = { type: 'list', ordered: false, items: [] }
      }
      listBuffer.items.push(bulletMatch[1])
      return
    }

    const orderedMatch = line.match(/^\d+[.)]\s+(.+)$/)
    if (orderedMatch) {
      if (!listBuffer || !listBuffer.ordered) {
        flushList()
        listBuffer = { type: 'list', ordered: true, items: [] }
      }
      listBuffer.items.push(orderedMatch[1])
      return
    }

    flushList()
    blocks.push({ type: 'p', text: line })
  })

  flushList()

  return (
    <div className="ai-reply-body">
      {blocks.map((block, idx) => {
        if (block.type === 'hr') {
          return <hr key={idx} className="ai-reply-divider" />
        }
        if (block.type === 'heading') {
          return (
            <h4 key={idx} className="ai-reply-heading">
              {renderInline(block.text)}
            </h4>
          )
        }
        if (block.type === 'list') {
          const Tag = block.ordered ? 'ol' : 'ul'
          return (
            <Tag key={idx} className={`ai-reply-list ${block.ordered ? 'ordered' : ''}`}>
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx}>{renderInline(item)}</li>
              ))}
            </Tag>
          )
        }
        return (
          <p key={idx} className="ai-reply-p">
            {renderInline(block.text)}
          </p>
        )
      })}
    </div>
  )
}

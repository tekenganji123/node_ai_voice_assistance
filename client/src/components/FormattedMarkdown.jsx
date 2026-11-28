import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Assistant message body — GFM markdown with chat styling. */
export default function FormattedMarkdown({ text, streaming }) {
  if (!text && streaming) {
    return null;
  }

  return (
    <div className="mdBody">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p className="mdP">{children}</p>,
          ul: ({ children }) => <ul className="mdUl">{children}</ul>,
          ol: ({ children }) => <ol className="mdOl">{children}</ol>,
          li: ({ children }) => <li className="mdLi">{children}</li>,
          code: ({ inline, children }) =>
            inline ? (
              <code className="mdCodeInline">{children}</code>
            ) : (
              <code className="mdCodeBlock">{children}</code>
            ),
          pre: ({ children }) => <pre className="mdPre">{children}</pre>,
          a: ({ href, children }) => (
            <a className="mdLink" href={href} target="_blank" rel="noreferrer">
              {children}
            </a>
          ),
          h1: ({ children }) => <h3 className="mdH">{children}</h3>,
          h2: ({ children }) => <h3 className="mdH">{children}</h3>,
          h3: ({ children }) => <h4 className="mdHSub">{children}</h4>,
          strong: ({ children }) => <strong className="mdStrong">{children}</strong>,
        }}
      >
        {text}
      </ReactMarkdown>
      {streaming && text ? <span className="streamCursor" aria-hidden>▍</span> : null}
    </div>
  );
}
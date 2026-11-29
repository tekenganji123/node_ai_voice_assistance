import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import CopyButton from "./CopyButton.jsx";

function nodeToText(node) {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeToText).join("");
  if (node.props?.children != null) return nodeToText(node.props.children);
  return "";
}

function CodeBlock({ children }) {
  const codeEl = Array.isArray(children)
    ? children.find((child) => child?.props)
    : children;
  const language = /language-([\w-]+)/.exec(codeEl?.props?.className || "")?.[1];
  const code = nodeToText(children).replace(/\n+$/, "");

  return (
    <div className="mdCodeWrap">
      <div className="mdCodeBar">
        <span className="mdCodeLang">{language || "code"}</span>
        <CopyButton text={code} label="Copy code" size={13} />
      </div>
      <pre className="mdPre">{children}</pre>
    </div>
  );
}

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
          code: ({ className, children }) => {
            const body = nodeToText(children);
            const fenced =
              /language-/.test(className || "") || body.includes("\n");
            return fenced ? (
              <code className="mdCodeBlock">{children}</code>
            ) : (
              <code className="mdCodeInline">{children}</code>
            );
          },
          pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
          a: ({ href, children }) => (
            <a className="mdLink" href={href} target="_blank" rel="noreferrer">
              {children}
            </a>
          ),
          img: ({ src, alt }) => (
            <figure className="mdFigure">
              <img
                className="mdImg"
                src={src}
                alt={alt ?? ""}
                loading="lazy"
                decoding="async"
              />
              {alt ? <figcaption className="mdFigCap">{alt}</figcaption> : null}
            </figure>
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
import React, { useState } from 'react';

interface CodeCopyButtonProps {
  text: string;
  className?: string;
}

/** Copies snippet text; shows a short "Copied" confirmation. */
export default function CodeCopyButton({
  text,
  className,
}: CodeCopyButtonProps): JSX.Element {
  const [copied, setCopied] = useState(false);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      className={`markdown-code-copy${className ? ` ${className}` : ''}`}
      onClick={onCopy}
      aria-label={copied ? 'Copied' : 'Copy code'}
    >
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

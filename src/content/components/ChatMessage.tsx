import type { ChatMessage as ChatMessageType } from '../utils/prompt-builder';

interface ChatMessageProps {
  message: ChatMessageType;
  streaming?: boolean;
}

// Minimal markdown: **bold**, headings, lists, paragraphs
function renderMarkdown(text: string): string {
  const result = text
    // Headings
    .replace(/^### (.+)$/gm, '<h4>$1</h4>')
    .replace(/^## (.+)$/gm, '<h3>$1</h3>')
    .replace(/^# (.+)$/gm, '<h2>$1</h2>')
    // Bold
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    // Italic
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    // Unordered lists
    .replace(/^[-*] (.+)$/gm, '<li>$1</li>')
    // Numbered lists
    .replace(/^\d+\. (.+)$/gm, '<li>$1</li>')
    // Line breaks
    .replace(/\n/g, '<br/>');

  // Wrap consecutive <li> items in <ul>, remove surrounding <br/>
  return result
    .replace(/((?:<li>.*?<\/li>)(?:<br\/>)?)+/g, (match) => {
      const cleaned = match.replace(/<br\/>/g, '');
      return `<ul>${cleaned}</ul>`;
    })
    .replace(/<br\/><ul>/g, '<ul>')
    .replace(/<\/ul><br\/>/g, '</ul>');
}

export default function ChatMessage({ message, streaming }: ChatMessageProps) {
  const isUser = message.role === 'user';
  const html = renderMarkdown(message.content);

  return (
    <div className={`yt-tscr-chat-msg ${isUser ? 'user' : 'assistant'}`}>
      <div className="yt-tscr-chat-msg-role">{isUser ? 'You' : 'AI'}</div>
      <div
        className="yt-tscr-chat-msg-content"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {streaming && !isUser && (
        <span className="yt-tscr-chat-cursor">&#x2588;</span>
      )}
    </div>
  );
}

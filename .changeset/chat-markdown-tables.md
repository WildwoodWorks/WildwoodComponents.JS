---
"@wildwood/core": minor
"@wildwood/react": minor
"@wildwood/react-native": minor
---

Markdown tables in AI chat, with the same rules as WildwoodComponents.Net. An assistant message that
holds a pipe table now shows a real table; before, it showed raw `| a | b |` lines.

- core: `parseChatMarkdown` splits a message into text and table blocks, and `chatMarkdownToHtml`
  renders it as escaped HTML.
- react: `AIChatComponent` shows the table inside the bubble, with sideways scrolling when it is wide.
- react-native: `AIChatComponent` shows a grid that scrolls sideways. Other text looks as it did before.

# Claude Mic

Chrome extension that adds a speech-to-text mic button to Claude.ai.

## Install

1. Go to `chrome://extensions/`
2. Enable **Developer mode** (top right toggle)
3. Click **Load unpacked**
4. Select the `claudemic` folder

## Usage

- Click the mic icon next to the chat input to start recording
- Speak your prompt
- Click again to stop
- Text gets inserted into the input field

## Updating Selectors

If Claude.ai updates their UI and the button stops working, edit the `SELECTORS` object at the top of `content.js`:

```js
const SELECTORS = {
  chatInput: '[data-testid="chat-input"]',
  chatInputFallbacks: [...],
  buttonContainer: 'div.relative.flex-1.flex.items-center.shrink.min-w-0.gap-1',
  buttonContainerFallbacks: [...]
};
```

## Files

- `manifest.json` - Extension config
- `content.js` - Mic button injection + speech recognition
- `styles.css` - Button styling

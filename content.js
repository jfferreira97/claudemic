// Claude Mic - Speech to Text Extension
(function() {
  'use strict';

  // ============================================
  // CONFIGURABLE SELECTORS - Update these when Claude.ai changes
  // ============================================
  const SELECTORS = {
    // The main chat input (contenteditable div)
    chatInput: '[data-testid="chat-input"]',

    // Alternative selectors for the input (fallbacks)
    chatInputFallbacks: [
      'div.ProseMirror[contenteditable="true"]',
      '[contenteditable="true"][role="textbox"]',
      'textarea[placeholder*="help"]'
    ],

    // The container where we inject the mic button
    // (the div with + button and extended thinking button)
    buttonContainer: 'div.relative.flex-1.flex.items-center.shrink.min-w-0.gap-1',

    // Alternative selectors for button container
    buttonContainerFallbacks: [
      'div.flex.items-center.gap-1',
    ]
  };
  // ============================================

  let isRecording = false;
  let shouldBeRecording = false; // Track user intent (only stop when user clicks)
  let recognition = null;
  let micButton = null;

  // Check for speech recognition support
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    console.error('Claude Mic: Speech recognition not supported in this browser');
    return;
  }

  // Initialize speech recognition
  function initSpeechRecognition() {
    recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      isRecording = true;
      updateMicButtonState();
    };

    recognition.onend = () => {
      isRecording = false;
      // Auto-restart if user hasn't clicked stop
      if (shouldBeRecording) {
        recognition.start();
      } else {
        updateMicButtonState();
      }
    };

    recognition.onerror = (event) => {
      console.error('Claude Mic: Speech recognition error', event.error);
      // Don't stop on "no-speech" error, just let it restart
      if (event.error === 'no-speech' && shouldBeRecording) {
        return; // Will auto-restart via onend
      }
      isRecording = false;
      shouldBeRecording = false;
      updateMicButtonState();
    };

    recognition.onresult = (event) => {
      const textarea = getTextarea();
      if (!textarea) return;

      let finalTranscript = '';
      let interimTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }

      if (finalTranscript) {
        insertTextIntoEditor(textarea, finalTranscript);
      }
    };
  }

  // Get the chat input element using configurable selectors
  function getTextarea() {
    // Try primary selector first
    let element = document.querySelector(SELECTORS.chatInput);
    if (element) return element;

    // Try fallback selectors
    for (const selector of SELECTORS.chatInputFallbacks) {
      element = document.querySelector(selector);
      if (element) return element;
    }

    return null;
  }

  // Get button container using configurable selectors
  function getButtonContainer() {
    // Try primary selector first
    let container = document.querySelector(SELECTORS.buttonContainer);
    if (container) return container;

    // Try fallback selectors
    for (const selector of SELECTORS.buttonContainerFallbacks) {
      container = document.querySelector(selector);
      if (container) return container;
    }

    return null;
  }

  // Insert text into the ProseMirror/TipTap editor
  function insertTextIntoEditor(element, text) {
    // Focus the editor first
    element.focus();

    // For ProseMirror/TipTap contenteditable
    if (element.getAttribute('contenteditable') === 'true') {
      const selection = window.getSelection();

      // If there's a selection, work with it
      if (selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);

        // Check if we're inside the editor
        if (element.contains(range.commonAncestorContainer)) {
          range.deleteContents();
          const textNode = document.createTextNode(text);
          range.insertNode(textNode);

          // Move cursor after inserted text
          range.setStartAfter(textNode);
          range.setEndAfter(textNode);
          selection.removeAllRanges();
          selection.addRange(range);
        } else {
          // Selection is outside, append to end
          appendTextToEditor(element, text);
        }
      } else {
        // No selection, append to end
        appendTextToEditor(element, text);
      }

      // Trigger input event for ProseMirror to pick up
      element.dispatchEvent(new InputEvent('input', {
        bubbles: true,
        cancelable: true,
        inputType: 'insertText',
        data: text
      }));
    } else {
      // Regular textarea/input
      const start = element.selectionStart || 0;
      const end = element.selectionEnd || 0;
      const value = element.value || '';
      element.value = value.substring(0, start) + text + value.substring(end);
      element.selectionStart = element.selectionEnd = start + text.length;
      element.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  // Helper to append text to contenteditable element
  function appendTextToEditor(element, text) {
    // Find the last paragraph or create cursor position at end
    const paragraphs = element.querySelectorAll('p');
    const lastParagraph = paragraphs.length > 0 ? paragraphs[paragraphs.length - 1] : element;

    const selection = window.getSelection();
    const range = document.createRange();

    // Position at end of last paragraph
    if (lastParagraph.lastChild) {
      range.setStartAfter(lastParagraph.lastChild);
    } else {
      range.setStart(lastParagraph, 0);
    }
    range.collapse(true);

    // Insert text
    const textNode = document.createTextNode(text);
    range.insertNode(textNode);

    // Move cursor after text
    range.setStartAfter(textNode);
    range.setEndAfter(textNode);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  // Create the mic button
  function createMicButton() {
    const button = document.createElement('button');
    button.className = 'claude-mic-btn transition-all h-8 flex items-center group !pointer-events-auto !outline-offset-1 overflow-hidden px-1.5 min-w-8 rounded-lg justify-center text-text-300 hover:text-text-200/90 hover:bg-bg-200 active:scale-[0.98]';
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', 'Voice input');
    button.setAttribute('title', 'Click to start voice input');
    button.type = 'button';

    button.innerHTML = `
      <div style="width: 16px; height: 16px; display: flex; align-items: center; justify-content: center;">
        <svg class="claude-mic-icon" width="20" height="20" viewBox="0 0 20 20" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="flex-shrink: 0;">
          <path d="M10 2C11.6569 2 13 3.34315 13 5V10C13 11.6569 11.6569 13 10 13C8.34315 13 7 11.6569 7 10V5C7 3.34315 8.34315 2 10 2ZM10 3C8.89543 3 8 3.89543 8 5V10C8 11.1046 8.89543 12 10 12C11.1046 12 12 11.1046 12 10V5C12 3.89543 11.1046 3 10 3Z"/>
          <path d="M5 9.5C5.27614 9.5 5.5 9.72386 5.5 10C5.5 12.4853 7.51472 14.5 10 14.5C12.4853 14.5 14.5 12.4853 14.5 10C14.5 9.72386 14.7239 9.5 15 9.5C15.2761 9.5 15.5 9.72386 15.5 10C15.5 12.9727 13.1599 15.4062 10.2261 15.4952L10.5 15.5V17.5C10.5 17.7761 10.2761 18 10 18C9.72386 18 9.5 17.7761 9.5 17.5V15.5L9.77393 15.4952C6.84008 15.4062 4.5 12.9727 4.5 10C4.5 9.72386 4.72386 9.5 5 9.5Z"/>
        </svg>
      </div>
    `;

    button.addEventListener('click', toggleRecording);

    return button;
  }

  // Toggle recording state
  function toggleRecording() {
    if (!recognition) {
      initSpeechRecognition();
    }

    if (shouldBeRecording) {
      // User wants to stop
      shouldBeRecording = false;
      recognition.stop();
    } else {
      // User wants to start
      shouldBeRecording = true;
      recognition.start();
    }
  }

  // Update button visual state
  function updateMicButtonState() {
    if (!micButton) return;

    if (isRecording) {
      micButton.classList.add('recording');
      micButton.setAttribute('aria-pressed', 'true');
      micButton.setAttribute('title', 'Click to stop voice input');
    } else {
      micButton.classList.remove('recording');
      micButton.setAttribute('aria-pressed', 'false');
      micButton.setAttribute('title', 'Click to start voice input');
    }
  }

  // Find the target container and inject the button
  function injectMicButton() {
    // Check if already injected
    if (document.querySelector('.claude-mic-btn')) return;

    const targetContainer = getButtonContainer();

    if (targetContainer) {
      micButton = createMicButton();

      // Create a wrapper div similar to the extended thinking button
      const wrapper = document.createElement('div');
      wrapper.className = 'flex shrink min-w-8 !shrink-0 claude-mic-wrapper';
      wrapper.setAttribute('data-state', 'closed');
      wrapper.style.opacity = '1';
      wrapper.appendChild(micButton);

      // Insert after the second child (after extended thinking button)
      const children = targetContainer.children;
      if (children.length >= 2) {
        children[1].after(wrapper);
      } else {
        targetContainer.appendChild(wrapper);
      }

      console.log('Claude Mic: Button injected successfully');
    }
  }

  // Observer to handle dynamic page changes
  function setupObserver() {
    const observer = new MutationObserver((mutations) => {
      // Check if our button is still present, if not, re-inject
      if (!document.querySelector('.claude-mic-btn')) {
        injectMicButton();
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  // Initialize
  function init() {
    // Wait a bit for the page to fully render
    setTimeout(() => {
      injectMicButton();
      setupObserver();
    }, 1000);
  }

  // Start when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

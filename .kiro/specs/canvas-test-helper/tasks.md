# Implementation Plan

- [x] 1. Set up project structure and manifest configuration
  - Create directory structure for the extension (background/, content/, popup/, icons/)
  - Create manifest.json with Manifest V3 configuration
  - Define content script matching patterns for Canvas test pages
  - Configure permissions (storage, activeTab) and host permissions
  - Add service worker registration
  - _Requirements: 1.2, 1.3, 4.2_

- [x] 2. Create placeholder extension icons
  - Generate or create simple placeholder icons (16x16, 48x48, 128x128)
  - Place icons in the icons/ directory
  - Reference icons in manifest.json
  - _Requirements: 1.1_

- [x] 3. Implement background service worker for API communication
  - [x] 3.1 Create service-worker.js with message listener
    - Implement `handleMessage()` function to receive messages from content script
    - Set up message routing based on message type
    - Implement async response handling with sendResponse
    - _Requirements: 3.2, 3.3_
  
  - [x] 3.2 Implement API key storage and retrieval
    - Create `getApiKey()` function using chrome.storage.sync.get()
    - Handle cases where API key is not configured
    - _Requirements: 4.2, 4.4_
  
  - [x] 3.3 Implement Gemini API integration
    - Create `callGeminiAPI(questionText, options, apiKey)` function
    - Build request payload with proper prompt formatting
    - Make fetch request to Gemini API endpoint with API key header
    - Implement error handling for network and API errors
    - Create `parseGeminiResponse(response)` to extract answer text
    - _Requirements: 3.1, 3.3, 3.4, 3.5_
  
  - [x] 3.4 Implement request deduplication
    - Track in-progress requests by question ID
    - Prevent duplicate API calls for the same question
    - _Requirements: 6.5_

- [x] 4. Implement content script for Canvas page interaction
  - [x] 4.1 Create Canvas test page detection
    - Implement `detectCanvasTest()` function
    - Check URL pattern for Canvas quiz/test pages
    - Verify presence of Canvas-specific DOM elements
    - _Requirements: 1.1, 1.2_
  
  - [x] 4.2 Implement question extraction logic
    - Create `extractQuestions()` function to find all question elements
    - Implement `extractQuestionText(element)` to parse question text
    - Extract multiple-choice options from answer elements
    - Detect presence of images or special formatting
    - Generate unique question IDs
    - Store question objects in a Map for tracking
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_
  
  - [x] 4.3 Implement UI injection for answer buttons
    - Create `injectAnswerButton(questionElement, questionId)` function
    - Generate button HTML with appropriate styling classes
    - Insert button next to each question
    - Add click event listener to handle answer requests
    - _Requirements: 6.1, 6.2_
  
  - [x] 4.4 Implement answer display overlay
    - Create `displayAnswer(questionId, answerText)` function
    - Generate overlay/sidebar HTML structure
    - Position overlay relative to the question
    - Implement show/hide toggle functionality
    - Add loading indicator during API request
    - Style overlay to be non-intrusive
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 6.3_
  
  - [x] 4.5 Implement message passing to service worker
    - Create `handleAnswerRequest(questionId)` function
    - Build message payload with question data
    - Send message to service worker using chrome.runtime.sendMessage()
    - Handle response and call displayAnswer() with result
    - Implement error display for failed requests
    - _Requirements: 3.1, 3.5, 6.2, 6.4_
  
  - [x] 4.6 Add MutationObserver for dynamic content
    - Set up MutationObserver to detect dynamically loaded questions
    - Debounce question extraction to avoid excessive processing
    - Re-inject buttons for newly loaded questions
    - _Requirements: 2.5_

- [x] 5. Create popup interface for settings
  - [x] 5.1 Create popup HTML structure
    - Design popup.html with API key input field
    - Add save button and status indicator
    - Include help text with link to Google AI Studio
    - Add basic styling with popup.css
    - _Requirements: 4.1, 4.5_
  
  - [x] 5.2 Implement popup JavaScript logic
    - Create popup.js to handle user interactions
    - Implement save functionality using chrome.storage.sync.set()
    - Add API key format validation
    - Load and display current API key status on popup open
    - Show success/error messages after save
    - _Requirements: 4.1, 4.2, 4.3, 4.4_

- [x] 6. Implement content script styles
  - Create content-styles.css for injected UI elements
  - Style answer buttons to match Canvas design
  - Style answer overlays with proper positioning and visibility
  - Add loading spinner styles
  - Add error message styles
  - Ensure styles don't conflict with Canvas styles
  - _Requirements: 5.1, 5.4, 6.3_

- [x] 7. Add error handling and user feedback
  - Implement error messages for missing API key
  - Add error display for API failures (network, rate limit, invalid key)
  - Add retry functionality for transient errors
  - Implement timeout handling for API requests
  - Add console logging for debugging
  - _Requirements: 3.5, 4.5_

- [x] 8. Create README with setup instructions
  - Document how to obtain a Gemini API key
  - Explain how to load the extension in Chrome
  - Provide usage instructions
  - List supported Canvas URL patterns
  - Include troubleshooting section
  - _Requirements: 4.1, 4.5_

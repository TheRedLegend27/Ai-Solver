# Design Document

## Overview

The Canvas Test Helper is a Chrome extension built with Manifest V3 that assists students with Canvas practice tests by extracting questions and generating answers using Google's Gemini API. The extension uses a content script to interact with Canvas pages, a background service worker to handle API calls, and a popup interface for configuration.

### Key Design Decisions

1. **Manifest V3**: Using the latest Chrome extension standard for better security and performance
2. **Service Worker Architecture**: Background processing handled by a service worker instead of persistent background pages
3. **Message Passing**: Communication between content scripts and service worker via Chrome's messaging API
4. **Direct API Integration**: Using Gemini API REST endpoint for simplicity and compatibility with service workers
5. **In-Page UI**: Injecting UI elements directly into Canvas pages for seamless user experience

## Architecture

### Component Diagram

```mermaid
graph TB
    A[Canvas Web Page] --> B[Content Script]
    B --> C[Background Service Worker]
    C --> D[Gemini API]
    E[Popup UI] --> C
    C --> F[Chrome Storage API]
    B --> G[Injected UI Components]
    G --> A
```

### Extension Structure

```
canvas-test-helper/
├── manifest.json
├── background/
│   └── service-worker.js
├── content/
│   ├── content-script.js
│   └── content-styles.css
├── popup/
│   ├── popup.html
│   ├── popup.js
│   └── popup.css
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

## Components and Interfaces

### 1. Manifest Configuration (manifest.json)

**Purpose**: Defines extension metadata, permissions, and component registration

**Key Elements**:
- Manifest version 3
- Content script injection for Canvas domains
- Service worker registration
- Required permissions: `storage`, `activeTab`
- Host permissions for Canvas domains and Gemini API

**Content Script Matching**:
```json
"content_scripts": [{
  "matches": ["*://*.instructure.com/courses/*/quizzes/*/take*"],
  "js": ["content/content-script.js"],
  "css": ["content/content-styles.css"]
}]
```

### 2. Content Script (content-script.js)

**Purpose**: Runs in Canvas page context to detect questions, inject UI, and coordinate with service worker

**Responsibilities**:
- Detect Canvas test pages by analyzing DOM structure
- Extract question text and multiple-choice options
- Inject "Get Answer" buttons next to each question
- Display answer overlays when responses are received
- Handle user interactions with injected UI elements
- Communicate with service worker via message passing

**Key Functions**:
- `detectCanvasTest()`: Identifies if current page is a Canvas test
- `extractQuestions()`: Parses DOM to find all question elements
- `extractQuestionText(element)`: Extracts text from a single question
- `injectAnswerButton(questionElement, questionId)`: Adds UI button to question
- `displayAnswer(questionId, answerText)`: Shows answer in overlay
- `handleAnswerRequest(questionId)`: Sends question to service worker

**DOM Selectors** (Canvas-specific):
- Questions: `.question` or `[data-question-id]`
- Question text: `.question_text` or `.question-stem`
- Answer options: `.answer` or `.answer_text`

### 3. Background Service Worker (service-worker.js)

**Purpose**: Handles API communication, manages storage, and coordinates between components

**Responsibilities**:
- Receive question requests from content script
- Retrieve API key from Chrome storage
- Make HTTP requests to Gemini API
- Parse API responses and extract answer text
- Send answers back to content script
- Handle errors and retry logic

**Key Functions**:
- `handleMessage(message, sender, sendResponse)`: Message listener for content script requests
- `getApiKey()`: Retrieves stored Gemini API key
- `callGeminiAPI(questionText, apiKey)`: Makes API request
- `parseGeminiResponse(response)`: Extracts answer from API response

**Message Protocol**:
```javascript
// Request from content script
{
  type: 'GET_ANSWER',
  questionId: 'q123',
  questionText: 'What is...?',
  options: ['A) ...', 'B) ...']
}

// Response to content script
{
  type: 'ANSWER_RESPONSE',
  questionId: 'q123',
  answer: 'The correct answer is...',
  success: true
}

// Error response
{
  type: 'ANSWER_RESPONSE',
  questionId: 'q123',
  error: 'API key not configured',
  success: false
}
```

### 4. Popup Interface (popup.html/js)

**Purpose**: Provides settings UI for API key configuration

**Responsibilities**:
- Display input field for Gemini API key
- Save API key to Chrome storage
- Validate API key format
- Show current configuration status
- Provide link to Gemini API key generation

**UI Elements**:
- API key input field (password type)
- Save button
- Status indicator (configured/not configured)
- Help text with link to Google AI Studio

**Storage Key**: `gemini_api_key`

## Data Models

### Question Object
```javascript
{
  id: string,              // Unique identifier (generated or from DOM)
  text: string,            // Question text content
  options: string[],       // Array of answer options (if multiple choice)
  element: HTMLElement,    // Reference to DOM element
  hasImages: boolean,      // Whether question contains images
  answered: boolean        // Whether answer has been requested
}
```

### Answer Object
```javascript
{
  questionId: string,      // Matches question.id
  text: string,            // AI-generated answer
  timestamp: number,       // When answer was generated
  cached: boolean          // Whether answer was cached
}
```

### Storage Schema
```javascript
{
  gemini_api_key: string,  // User's Gemini API key
  answers_cache: {         // Optional: cache answers per test
    [testId]: {
      [questionId]: {
        answer: string,
        timestamp: number
      }
    }
  }
}
```

## API Integration

### Gemini API Configuration

**Endpoint**: `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent`

**Authentication**: API key passed in `x-goog-api-key` header

**Request Format**:
```javascript
{
  contents: [{
    parts: [{
      text: `You are helping a student with a practice test. Answer the following question clearly and concisely:\n\n${questionText}\n\nOptions:\n${options.join('\n')}`
    }]
  }]
}
```

**Response Parsing**:
```javascript
const answer = response.candidates[0].content.parts[0].text;
```

**Error Handling**:
- 400: Invalid request format
- 401/403: Invalid API key
- 429: Rate limit exceeded
- 500: API server error

## Error Handling

### Error Categories

1. **Configuration Errors**
   - Missing API key: Prompt user to configure in popup
   - Invalid API key format: Show validation error

2. **Network Errors**
   - API request timeout: Retry once, then show error
   - No internet connection: Display offline message

3. **API Errors**
   - Rate limiting: Show "Too many requests" message
   - Invalid response: Log error and show generic message

4. **DOM Errors**
   - Question not found: Skip silently
   - Injection failed: Log warning, continue with other questions

### Error Display

- Errors shown in answer overlay with red styling
- Retry button provided for transient errors
- Configuration errors link to popup settings

## Testing Strategy

### Manual Testing Scenarios

1. **Canvas Page Detection**
   - Navigate to Canvas test page
   - Verify extension activates
   - Navigate to non-test Canvas page
   - Verify extension remains inactive

2. **Question Extraction**
   - Test with multiple-choice questions
   - Test with true/false questions
   - Test with essay questions
   - Test with questions containing images

3. **API Integration**
   - Configure valid API key
   - Request answer for a question
   - Verify answer displays correctly
   - Test with invalid API key
   - Test with no API key configured

4. **UI Interaction**
   - Click "Get Answer" button
   - Verify loading indicator appears
   - Verify answer displays in overlay
   - Test show/hide functionality
   - Test multiple simultaneous requests

5. **Error Scenarios**
   - Disconnect internet and request answer
   - Use invalid API key
   - Test rate limiting behavior

### Browser Compatibility

- Primary target: Chrome 88+
- Test on latest Chrome stable
- Verify Manifest V3 compatibility

## Security Considerations

1. **API Key Storage**
   - Store in Chrome's sync storage (encrypted by Chrome)
   - Never expose in content script context
   - Only accessible by service worker

2. **Content Security Policy**
   - No inline scripts in popup
   - No eval() or unsafe practices
   - External requests only to Gemini API

3. **Permissions**
   - Request minimal permissions
   - Use `activeTab` instead of broad host permissions where possible
   - Clearly document why each permission is needed

4. **Data Privacy**
   - No question data stored permanently
   - Optional answer caching (disabled by default)
   - No analytics or tracking

## Performance Considerations

1. **DOM Observation**
   - Use MutationObserver for dynamic question loading
   - Debounce question extraction to avoid excessive processing

2. **API Calls**
   - Prevent duplicate requests for same question
   - Implement request queuing if multiple questions requested
   - Consider caching answers per session

3. **UI Injection**
   - Minimize DOM manipulation
   - Use CSS for styling instead of inline styles
   - Lazy-load answer overlays

## Future Enhancements

1. **Answer Caching**: Store answers per test to avoid redundant API calls
2. **Batch Processing**: Request answers for all questions at once
3. **Explanation Mode**: Request detailed explanations instead of just answers
4. **Multiple AI Models**: Support for different Gemini models or other AI providers
5. **Keyboard Shortcuts**: Quick access to answer requests
6. **Answer History**: View previously requested answers

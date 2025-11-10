// Background service worker for Canvas Test Helper
// Handles API communication with Gemini API

console.log('Canvas Test Helper service worker loaded');

// Track in-progress requests to prevent duplicates
const inProgressRequests = new Map();

// Message listener for content script requests
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender, sendResponse);
  // Return true to indicate we'll send response asynchronously
  return true;
});

/**
 * Handles incoming messages from content scripts
 * @param {Object} message - The message object
 * @param {Object} sender - Information about the sender
 * @param {Function} sendResponse - Callback to send response
 */
async function handleMessage(message, sender, sendResponse) {
  try {
    // Route based on message type
    switch (message.type) {
      case 'GET_ANSWER':
        await handleGetAnswer(message, sendResponse);
        break;
      case 'OPEN_SETTINGS':
        // Open extension popup/settings
        chrome.action.openPopup();
        sendResponse({ success: true });
        break;
      default:
        console.warn(`Unknown message type: ${message.type}`);
        sendResponse({
          success: false,
          error: `Unknown message type: ${message.type}`
        });
    }
  } catch (error) {
    console.error('Error handling message:', error);
    sendResponse({
      success: false,
      error: error.message || 'An unexpected error occurred'
    });
  }
}

/**
 * Handles GET_ANSWER requests
 * @param {Object} message - The message containing questionId, questionText, and options
 * @param {Function} sendResponse - Callback to send response
 */
async function handleGetAnswer(message, sendResponse) {
  const { questionId, questionText, options } = message;
  
  console.log(`Processing GET_ANSWER request for question ${questionId}`);
  
  // Validate question text
  if (!questionText) {
    console.error(`Question ${questionId}: Missing question text`);
    sendResponse({
      type: 'ANSWER_RESPONSE',
      questionId,
      success: false,
      error: 'Question text is required'
    });
    return;
  }

  // Check if request is already in progress
  if (inProgressRequests.has(questionId)) {
    console.warn(`Question ${questionId}: Request already in progress`);
    sendResponse({
      type: 'ANSWER_RESPONSE',
      questionId,
      success: false,
      error: 'Request already in progress for this question'
    });
    return;
  }

  // Get API key
  const apiKey = await getApiKey();
  if (!apiKey) {
    console.error(`Question ${questionId}: API key not configured`);
    sendResponse({
      type: 'ANSWER_RESPONSE',
      questionId,
      success: false,
      error: 'API key not configured. Please set your Gemini API key in the extension settings.'
    });
    return;
  }

  // Mark request as in progress
  inProgressRequests.set(questionId, true);
  console.log(`Question ${questionId}: Request marked as in progress`);

  try {
    // Call Gemini API
    console.log(`Question ${questionId}: Calling Gemini API`);
    const answer = await callGeminiAPI(questionText, options, apiKey);
    
    console.log(`Question ${questionId}: Successfully received answer (${answer.length} characters)`);
    sendResponse({
      type: 'ANSWER_RESPONSE',
      questionId,
      success: true,
      answer
    });
  } catch (error) {
    console.error(`Question ${questionId}: Error getting answer:`, error);
    sendResponse({
      type: 'ANSWER_RESPONSE',
      questionId,
      success: false,
      error: error.message || 'An unexpected error occurred'
    });
  } finally {
    // Remove from in-progress tracking
    inProgressRequests.delete(questionId);
    console.log(`Question ${questionId}: Request completed and removed from tracking`);
  }
}

/**
 * Retrieves the stored Gemini API key from Chrome storage
 * @returns {Promise<string|null>} The API key or null if not configured
 */
async function getApiKey() {
  try {
    console.log('Retrieving API key from storage');
    const result = await chrome.storage.sync.get(['gemini_api_key']);
    
    if (result.gemini_api_key) {
      console.log('API key found in storage');
      return result.gemini_api_key;
    } else {
      console.warn('No API key found in storage');
      return null;
    }
  } catch (error) {
    console.error('Error retrieving API key from storage:', error);
    return null;
  }
}

/**
 * Calls the Gemini API to generate an answer for the question
 * @param {string} questionText - The question text
 * @param {Array<string>} options - Array of answer options (if multiple choice)
 * @param {string} apiKey - The Gemini API key
 * @param {number} retryCount - Current retry attempt (default 0)
 * @returns {Promise<string>} The generated answer text
 */
async function callGeminiAPI(questionText, options, apiKey, retryCount = 0) {
  const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent';
  const TIMEOUT_MS = 30000; // 30 second timeout
  const MAX_RETRIES = 1; // Retry once for transient errors
  
  // Build the prompt
  let prompt = 'You are helping a student with a practice test. Answer the following question clearly and concisely:\n\n';
  prompt += questionText;
  
  if (options && options.length > 0) {
    prompt += '\n\nOptions:\n';
    prompt += options.join('\n');
  }
  
  // Build request payload
  const requestBody = {
    contents: [{
      parts: [{
        text: prompt
      }]
    }]
  };
  
  try {
    console.log(`Making API request (attempt ${retryCount + 1}/${MAX_RETRIES + 1})`);
    
    // Create abort controller for timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);
    
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error(`API error response (status ${response.status}):`, errorText);
      
      // Handle specific error codes
      if (response.status === 400) {
        throw new Error('Invalid request format. Please try again.');
      } else if (response.status === 401 || response.status === 403) {
        throw new Error('Invalid API key. Please check your configuration in the extension settings.');
      } else if (response.status === 429) {
        throw new Error('Rate limit exceeded. Please wait a moment and try again.');
      } else if (response.status === 503) {
        // Service unavailable - retry if possible
        if (retryCount < MAX_RETRIES) {
          console.log('Service unavailable, retrying...');
          await sleep(2000); // Wait 2 seconds before retry
          return callGeminiAPI(questionText, options, apiKey, retryCount + 1);
        }
        throw new Error('Gemini API is temporarily unavailable. Please try again later.');
      } else if (response.status >= 500) {
        // Server error - retry if possible
        if (retryCount < MAX_RETRIES) {
          console.log('Server error, retrying...');
          await sleep(2000); // Wait 2 seconds before retry
          return callGeminiAPI(questionText, options, apiKey, retryCount + 1);
        }
        throw new Error('Gemini API server error. Please try again later.');
      } else {
        throw new Error(`API request failed with status ${response.status}. Please try again.`);
      }
    }
    
    const data = await response.json();
    console.log('API request successful');
    return parseGeminiResponse(data);
    
  } catch (error) {
    // Handle abort/timeout errors
    if (error.name === 'AbortError') {
      console.error('Request timeout');
      if (retryCount < MAX_RETRIES) {
        console.log('Timeout occurred, retrying...');
        return callGeminiAPI(questionText, options, apiKey, retryCount + 1);
      }
      throw new Error('Request timed out. Please check your connection and try again.');
    }
    
    // Handle network errors
    if (error.message.includes('fetch') || error.message.includes('NetworkError') || error.name === 'TypeError') {
      console.error('Network error:', error);
      if (retryCount < MAX_RETRIES) {
        console.log('Network error, retrying...');
        await sleep(2000);
        return callGeminiAPI(questionText, options, apiKey, retryCount + 1);
      }
      throw new Error('Network error. Please check your internet connection and try again.');
    }
    
    // Re-throw other errors
    console.error('API call error:', error);
    throw error;
  }
}

/**
 * Sleep utility for retry delays
 * @param {number} ms - Milliseconds to sleep
 * @returns {Promise<void>}
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Parses the Gemini API response to extract the answer text
 * @param {Object} response - The API response object
 * @returns {string} The extracted answer text
 */
function parseGeminiResponse(response) {
  try {
    console.log('Parsing API response');
    
    // Check for candidates
    if (!response.candidates || response.candidates.length === 0) {
      console.error('No candidates in response:', response);
      
      // Check for specific error conditions
      if (response.promptFeedback) {
        const feedback = response.promptFeedback;
        if (feedback.blockReason) {
          throw new Error(`Content blocked: ${feedback.blockReason}. Please try rephrasing your question.`);
        }
      }
      
      throw new Error('No response generated by the API. Please try again.');
    }
    
    const candidate = response.candidates[0];
    
    // Check for finish reason
    if (candidate.finishReason && candidate.finishReason !== 'STOP') {
      console.warn('Unexpected finish reason:', candidate.finishReason);
      if (candidate.finishReason === 'SAFETY') {
        throw new Error('Response blocked due to safety filters. Please try a different question.');
      } else if (candidate.finishReason === 'MAX_TOKENS') {
        throw new Error('Response was too long and was truncated. Please try a simpler question.');
      }
    }
    
    // Extract content
    if (!candidate.content || !candidate.content.parts || candidate.content.parts.length === 0) {
      console.error('Invalid content structure:', candidate);
      throw new Error('Invalid response format from API. Please try again.');
    }
    
    const answerText = candidate.content.parts[0].text;
    
    if (!answerText || answerText.trim().length === 0) {
      throw new Error('Empty response from API. Please try again.');
    }
    
    console.log('Successfully parsed API response');
    return answerText;
    
  } catch (error) {
    console.error('Error parsing API response:', error);
    // Re-throw if it's already a formatted error
    if (error.message.includes('blocked') || error.message.includes('truncated') || error.message.includes('Empty')) {
      throw error;
    }
    throw new Error('Failed to parse API response. Please try again.');
  }
}

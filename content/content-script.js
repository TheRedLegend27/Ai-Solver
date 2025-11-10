// Content script for Canvas Test Helper
// Runs in Canvas page context to detect questions and inject UI

console.log('Canvas Test Helper content script loaded');

// Store questions and their state
const questions = new Map();
const inProgressRequests = new Set();

/**
 * Detects if the current page is a Canvas test page
 * @returns {boolean} True if this is a Canvas test page
 */
function detectCanvasTest() {
  // Check URL pattern for Canvas quiz/test pages
  const urlPattern = /\/courses\/\d+\/quizzes\/\d+\/take/;
  if (!urlPattern.test(window.location.href)) {
    console.log('Not a Canvas test page (URL check failed)');
    return false;
  }

  // Verify presence of Canvas-specific DOM elements
  const canvasQuizContainer = document.querySelector('#questions') || 
                              document.querySelector('.question_list') ||
                              document.querySelector('[data-testid="questions-container"]');
  
  if (!canvasQuizContainer) {
    console.log('Not a Canvas test page (DOM check failed)');
    return false;
  }

  console.log('Canvas test page detected');
  return true;
}

/**
 * Extracts text content from a question element
 * @param {HTMLElement} element - The question DOM element
 * @returns {Object} Question data with text, options, and metadata
 */
function extractQuestionText(element) {
  // Extract question text
  const questionTextElement = element.querySelector('.question_text') || 
                              element.querySelector('.question-stem') ||
                              element.querySelector('[class*="question"]');
  
  const questionText = questionTextElement ? questionTextElement.textContent.trim() : '';
  
  // Extract multiple-choice options
  const options = [];
  const answerElements = element.querySelectorAll('.answer') || 
                        element.querySelectorAll('.answer_text') ||
                        element.querySelectorAll('[class*="answer"]');
  
  answerElements.forEach((answerEl, index) => {
    const optionText = answerEl.textContent.trim();
    if (optionText) {
      options.push(optionText);
    }
  });

  // Detect presence of images
  const hasImages = element.querySelectorAll('img').length > 0;

  return {
    text: questionText,
    options: options,
    hasImages: hasImages
  };
}

/**
 * Extracts all questions from the Canvas page
 * @returns {Array} Array of question objects
 */
function extractQuestions() {
  const questionElements = document.querySelectorAll('.question') || 
                          document.querySelectorAll('[data-question-id]') ||
                          document.querySelectorAll('[class*="question_"]');
  
  console.log(`Found ${questionElements.length} question elements`);
  
  questionElements.forEach((element, index) => {
    // Generate unique question ID
    const questionId = element.getAttribute('data-question-id') || 
                      element.id || 
                      `question-${index}`;
    
    // Skip if already processed
    if (questions.has(questionId)) {
      return;
    }

    // Extract question data
    const questionData = extractQuestionText(element);
    
    // Store question object
    questions.set(questionId, {
      id: questionId,
      text: questionData.text,
      options: questionData.options,
      element: element,
      hasImages: questionData.hasImages,
      answered: false
    });

    // Inject answer button for this question
    injectAnswerButton(element, questionId);
  });

  return Array.from(questions.values());
}

/**
 * Injects a "Get Answer" button next to a question
 * @param {HTMLElement} questionElement - The question DOM element
 * @param {string} questionId - Unique identifier for the question
 */
function injectAnswerButton(questionElement, questionId) {
  // Check if button already exists
  if (questionElement.querySelector('.canvas-helper-button')) {
    return;
  }

  // Create button element
  const button = document.createElement('button');
  button.className = 'canvas-helper-button';
  button.textContent = 'Get Answer';
  button.setAttribute('data-question-id', questionId);
  
  // Add click event listener
  button.addEventListener('click', (e) => {
    e.preventDefault();
    handleAnswerRequest(questionId);
  });

  // Find appropriate insertion point
  const questionHeader = questionElement.querySelector('.header') || 
                        questionElement.querySelector('.question_text') ||
                        questionElement.firstElementChild;
  
  if (questionHeader) {
    // Insert button after the header/question text
    questionHeader.parentNode.insertBefore(button, questionHeader.nextSibling);
  } else {
    // Fallback: prepend to question element
    questionElement.insertBefore(button, questionElement.firstChild);
  }

  console.log(`Injected button for question ${questionId}`);
}

/**
 * Displays an answer in an overlay next to the question
 * @param {string} questionId - The question identifier
 * @param {string} answerText - The answer text to display
 */
function displayAnswer(questionId, answerText) {
  const question = questions.get(questionId);
  if (!question) {
    console.error(`Question ${questionId} not found`);
    return;
  }

  // Remove loading indicator
  const loadingOverlay = question.element.querySelector('.canvas-helper-loading');
  if (loadingOverlay) {
    loadingOverlay.remove();
  }

  // Check if overlay already exists
  let overlay = question.element.querySelector('.canvas-helper-overlay');
  
  if (!overlay) {
    // Create overlay element
    overlay = document.createElement('div');
    overlay.className = 'canvas-helper-overlay';
    
    // Create close button
    const closeButton = document.createElement('button');
    closeButton.className = 'canvas-helper-close';
    closeButton.textContent = '×';
    closeButton.addEventListener('click', () => {
      overlay.style.display = 'none';
    });
    
    overlay.appendChild(closeButton);
    
    // Create answer content container
    const answerContent = document.createElement('div');
    answerContent.className = 'canvas-helper-answer';
    overlay.appendChild(answerContent);
    
    // Insert overlay into question element
    question.element.appendChild(overlay);
  }

  // Update answer content
  const answerContent = overlay.querySelector('.canvas-helper-answer');
  answerContent.textContent = answerText;
  
  // Show overlay
  overlay.style.display = 'block';
  
  // Mark question as answered
  question.answered = true;
  
  console.log(`Displayed answer for question ${questionId}`);
}

/**
 * Displays an error message for a question
 * @param {string} questionId - The question identifier
 * @param {string} errorMessage - The error message to display
 * @param {boolean} showRetry - Whether to show a retry button
 */
function displayError(questionId, errorMessage, showRetry = true) {
  const question = questions.get(questionId);
  if (!question) {
    return;
  }

  // Remove loading indicator
  const loadingOverlay = question.element.querySelector('.canvas-helper-loading');
  if (loadingOverlay) {
    loadingOverlay.remove();
  }

  // Create or update error overlay
  let overlay = question.element.querySelector('.canvas-helper-overlay');
  
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'canvas-helper-overlay canvas-helper-error';
    question.element.appendChild(overlay);
  } else {
    // Update existing overlay to error state
    overlay.className = 'canvas-helper-overlay canvas-helper-error';
  }
  
  // Clear existing content
  overlay.innerHTML = '';
  
  // Add close button
  const closeButton = document.createElement('button');
  closeButton.className = 'canvas-helper-close';
  closeButton.textContent = '×';
  closeButton.addEventListener('click', () => {
    overlay.remove();
  });
  overlay.appendChild(closeButton);
  
  // Add error content
  const errorContent = document.createElement('div');
  errorContent.className = 'canvas-helper-answer';
  errorContent.textContent = `Error: ${errorMessage}`;
  overlay.appendChild(errorContent);
  
  // Add retry button for transient errors
  if (showRetry && isTransientError(errorMessage)) {
    const retryButton = document.createElement('button');
    retryButton.className = 'canvas-helper-retry';
    retryButton.textContent = 'Retry';
    retryButton.addEventListener('click', () => {
      overlay.remove();
      handleAnswerRequest(questionId);
    });
    overlay.appendChild(retryButton);
  }
  
  // Add settings link for configuration errors
  if (isConfigurationError(errorMessage)) {
    const settingsLink = document.createElement('button');
    settingsLink.className = 'canvas-helper-settings-link';
    settingsLink.textContent = 'Open Settings';
    settingsLink.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'OPEN_SETTINGS' });
    });
    overlay.appendChild(settingsLink);
  }
  
  overlay.style.display = 'block';
  
  console.error(`Error for question ${questionId}: ${errorMessage}`);
}

/**
 * Determines if an error is transient and can be retried
 * @param {string} errorMessage - The error message
 * @returns {boolean} True if error is transient
 */
function isTransientError(errorMessage) {
  const transientKeywords = [
    'network',
    'timeout',
    'timed out',
    'connection',
    'temporarily unavailable',
    'server error',
    'try again'
  ];
  
  const lowerMessage = errorMessage.toLowerCase();
  return transientKeywords.some(keyword => lowerMessage.includes(keyword));
}

/**
 * Determines if an error is related to configuration
 * @param {string} errorMessage - The error message
 * @returns {boolean} True if error is configuration-related
 */
function isConfigurationError(errorMessage) {
  const configKeywords = [
    'api key',
    'not configured',
    'invalid api key',
    'configuration'
  ];
  
  const lowerMessage = errorMessage.toLowerCase();
  return configKeywords.some(keyword => lowerMessage.includes(keyword));
}

/**
 * Handles a request to get an answer for a question
 * @param {string} questionId - The question identifier
 */
function handleAnswerRequest(questionId) {
  const question = questions.get(questionId);
  if (!question) {
    console.error(`Question ${questionId} not found`);
    return;
  }

  // Prevent duplicate requests
  if (inProgressRequests.has(questionId)) {
    console.log(`Request already in progress for question ${questionId}`);
    return;
  }

  // Validate question has text
  if (!question.text || question.text.trim().length === 0) {
    console.error(`Question ${questionId} has no text content`);
    displayError(questionId, 'Unable to extract question text. Please try refreshing the page.', false);
    return;
  }

  // Mark request as in progress
  inProgressRequests.add(questionId);

  // Show loading indicator
  const loadingOverlay = document.createElement('div');
  loadingOverlay.className = 'canvas-helper-loading';
  loadingOverlay.innerHTML = '<div class="canvas-helper-spinner"></div><div>Loading answer...</div>';
  question.element.appendChild(loadingOverlay);

  // Build message payload
  const message = {
    type: 'GET_ANSWER',
    questionId: questionId,
    questionText: question.text,
    options: question.options
  };

  console.log(`Sending answer request for question ${questionId}`, {
    textLength: question.text.length,
    optionsCount: question.options.length,
    hasImages: question.hasImages
  });

  // Send message to service worker
  chrome.runtime.sendMessage(message, (response) => {
    // Remove from in-progress set
    inProgressRequests.delete(questionId);

    // Check for runtime errors
    if (chrome.runtime.lastError) {
      console.error('Chrome runtime error:', chrome.runtime.lastError);
      displayError(
        questionId, 
        'Failed to communicate with extension. Please try reloading the page.',
        true
      );
      return;
    }

    // Check for missing response
    if (!response) {
      console.error('No response received from service worker');
      displayError(
        questionId, 
        'No response from extension. Please try again.',
        true
      );
      return;
    }

    // Handle response
    if (response.success) {
      console.log(`Successfully received answer for question ${questionId}`);
      displayAnswer(questionId, response.answer);
    } else {
      console.error(`Error response for question ${questionId}:`, response.error);
      displayError(questionId, response.error || 'Unknown error occurred. Please try again.');
    }
  });
}

/**
 * Sets up MutationObserver to detect dynamically loaded questions
 */
function setupMutationObserver() {
  let debounceTimer;
  
  try {
    const observer = new MutationObserver(() => {
      // Debounce to avoid excessive processing
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        console.log('DOM mutation detected, re-extracting questions');
        try {
          const newQuestions = extractQuestions();
          console.log(`Re-extraction complete: ${newQuestions.length} total questions`);
        } catch (error) {
          console.error('Error during question re-extraction:', error);
        }
      }, 500);
    });

    // Observe the questions container
    const questionsContainer = document.querySelector('#questions') || 
                              document.querySelector('.question_list') ||
                              document.body;
    
    if (questionsContainer) {
      observer.observe(questionsContainer, {
        childList: true,
        subtree: true
      });
      console.log('MutationObserver set up successfully on:', questionsContainer.tagName);
    } else {
      console.warn('Could not find questions container for MutationObserver');
    }
  } catch (error) {
    console.error('Error setting up MutationObserver:', error);
  }
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  console.log('DOM still loading, waiting for DOMContentLoaded event');
  document.addEventListener('DOMContentLoaded', init);
} else {
  console.log('DOM already loaded, initializing immediately');
  init();
}

function init() {
  console.log('Initializing Canvas Test Helper content script');
  console.log('Current URL:', window.location.href);
  console.log('Document ready state:', document.readyState);
  
  if (detectCanvasTest()) {
    console.log('Canvas test page detected - activating extension');
    const extractedQuestions = extractQuestions();
    console.log(`Extracted ${extractedQuestions.length} questions`);
    setupMutationObserver();
    console.log('Canvas Test Helper initialization complete');
  } else {
    console.log('Not a Canvas test page - extension will remain inactive');
  }
}

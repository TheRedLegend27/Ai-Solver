// Popup interface logic for Canvas Test Helper settings

// DOM elements
const apiKeyInput = document.getElementById('apiKeyInput');
const saveButton = document.getElementById('saveButton');
const messageDiv = document.getElementById('message');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');

// Load current API key status on popup open
document.addEventListener('DOMContentLoaded', async () => {
  await loadApiKeyStatus();
});

// Load and display current API key status
async function loadApiKeyStatus() {
  try {
    const result = await chrome.storage.sync.get(['gemini_api_key']);
    
    if (result.gemini_api_key) {
      // API key is configured
      statusDot.classList.add('configured');
      statusText.classList.add('configured');
      statusText.textContent = 'API key configured';
      
      // Show masked version of the key
      const maskedKey = maskApiKey(result.gemini_api_key);
      apiKeyInput.value = maskedKey;
      apiKeyInput.placeholder = 'API key is set';
    } else {
      // No API key configured
      statusDot.classList.remove('configured');
      statusText.classList.remove('configured');
      statusText.textContent = 'Not configured';
      apiKeyInput.value = '';
      apiKeyInput.placeholder = 'Enter your API key';
    }
  } catch (error) {
    console.error('Error loading API key status:', error);
    showMessage('Error loading settings', 'error');
  }
}

// Mask API key for display (show first 8 and last 4 characters)
function maskApiKey(key) {
  if (key.length <= 12) {
    return '•'.repeat(key.length);
  }
  const start = key.substring(0, 8);
  const end = key.substring(key.length - 4);
  const middle = '•'.repeat(Math.min(20, key.length - 12));
  return `${start}${middle}${end}`;
}

// Validate API key format
function validateApiKey(key) {
  // Basic validation: should be a non-empty string with reasonable length
  if (!key || typeof key !== 'string') {
    return { valid: false, message: 'API key is required' };
  }
  
  const trimmedKey = key.trim();
  
  if (trimmedKey.length < 20) {
    return { valid: false, message: 'API key appears to be too short' };
  }
  
  if (trimmedKey.length > 200) {
    return { valid: false, message: 'API key appears to be too long' };
  }
  
  // Check if it's the masked version
  if (trimmedKey.includes('•')) {
    return { valid: false, message: 'Please enter a new API key or leave unchanged' };
  }
  
  return { valid: true, message: '' };
}

// Save API key to Chrome storage
async function saveApiKey() {
  const apiKey = apiKeyInput.value.trim();
  
  // If the input contains masked characters, it means user didn't change it
  if (apiKey.includes('•')) {
    showMessage('API key is already configured', 'success');
    return;
  }
  
  // Validate API key
  const validation = validateApiKey(apiKey);
  if (!validation.valid) {
    console.error('API key validation failed:', validation.message);
    showMessage(validation.message, 'error');
    return;
  }
  
  // Disable button during save
  saveButton.disabled = true;
  saveButton.textContent = 'Saving...';
  
  try {
    console.log('Saving API key to storage');
    // Save to Chrome sync storage
    await chrome.storage.sync.set({ gemini_api_key: apiKey });
    
    console.log('API key saved successfully');
    showMessage('API key saved successfully!', 'success');
    
    // Reload status to show masked key
    setTimeout(async () => {
      await loadApiKeyStatus();
      saveButton.disabled = false;
      saveButton.textContent = 'Save API Key';
    }, 1000);
    
  } catch (error) {
    console.error('Error saving API key to storage:', error);
    
    // Provide more specific error message
    let errorMessage = 'Error saving API key. ';
    if (error.message.includes('quota')) {
      errorMessage += 'Storage quota exceeded.';
    } else if (error.message.includes('sync')) {
      errorMessage += 'Chrome sync is disabled.';
    } else {
      errorMessage += 'Please try again.';
    }
    
    showMessage(errorMessage, 'error');
    saveButton.disabled = false;
    saveButton.textContent = 'Save API Key';
  }
}

// Show success or error message
function showMessage(text, type) {
  messageDiv.textContent = text;
  messageDiv.className = `message ${type}`;
  
  // Auto-hide success messages after 3 seconds
  if (type === 'success') {
    setTimeout(() => {
      messageDiv.className = 'message';
      messageDiv.textContent = '';
    }, 3000);
  }
}

// Event listeners
saveButton.addEventListener('click', saveApiKey);

// Allow Enter key to save
apiKeyInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    saveApiKey();
  }
});

// Clear message when user starts typing
apiKeyInput.addEventListener('input', () => {
  if (messageDiv.classList.contains('error')) {
    messageDiv.className = 'message';
    messageDiv.textContent = '';
  }
});

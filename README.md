# Canvas Test Helper

A Chrome extension that helps students with Canvas practice tests by extracting questions and generating answers using Google's Gemini API.

## Features

- Automatically detects Canvas test pages
- Extracts questions and multiple-choice options
- Generates AI-powered answers using Gemini API
- Non-intrusive overlay interface
- Secure API key storage
- Request deduplication to prevent redundant API calls

## Prerequisites

- Google Chrome browser (version 88 or higher)
- A Gemini API key from Google AI Studio

## Getting a Gemini API Key

1. Visit [Google AI Studio](https://aistudio.google.com/app/apikey)
2. Sign in with your Google account
3. Click "Get API Key" or "Create API Key"
4. Copy your API key (it will look like: `AIzaSy...`)
5. Keep this key secure - you'll need it to configure the extension

## Installation

### Load the Extension in Chrome

1. Download or clone this repository to your local machine
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" by toggling the switch in the top-right corner
4. Click "Load unpacked"
5. Select the directory containing this extension (the folder with `manifest.json`)
6. The Canvas Test Helper extension should now appear in your extensions list

### Configure Your API Key

1. Click the extension icon in your Chrome toolbar
2. Enter your Gemini API key in the input field
3. Click "Save"
4. You should see a confirmation message that your key has been saved

## Usage

### Taking a Practice Test

1. Navigate to a Canvas test page (the URL should match the pattern: `*.instructure.com/courses/*/quizzes/*/take*`)
2. The extension will automatically detect the test page and inject "Get Answer" buttons next to each question
3. Click the "Get Answer" button next to any question you want help with
4. A loading indicator will appear while the AI generates an answer
5. The answer will be displayed in an overlay next to the question
6. You can request answers for multiple questions independently

### Managing Answers

- Click the answer overlay to toggle between showing and hiding the answer
- Answers remain visible as you navigate between questions on the same test
- The extension prevents duplicate requests for the same question while a request is in progress

## Supported Canvas URL Patterns

The extension activates on Canvas test pages matching these patterns:

- `https://*.instructure.com/courses/*/quizzes/*/take*`
- `http://*.instructure.com/courses/*/quizzes/*/take*`

If your Canvas instance uses a different domain, you may need to modify the `content_scripts` section in `manifest.json`.

## Troubleshooting

### Extension Not Activating

- **Check the URL**: Ensure you're on a Canvas test page (URL should contain `/quizzes/` and `/take`)
- **Reload the page**: Try refreshing the Canvas page after installing the extension
- **Check extension status**: Go to `chrome://extensions/` and verify the extension is enabled

### "API Key Not Configured" Error

- Click the extension icon and enter your Gemini API key
- Make sure you copied the entire key from Google AI Studio
- Try saving the key again

### "API Request Failed" Error

- **Check your internet connection**: The extension requires an active internet connection
- **Verify API key**: Ensure your API key is valid and hasn't been revoked
- **Rate limiting**: If you see "Too many requests", wait a few minutes before trying again
- **API quota**: Check your [Google AI Studio usage](https://aistudio.google.com/) to ensure you haven't exceeded your quota

### Questions Not Detected

- **Canvas structure**: The extension looks for specific Canvas DOM elements (`.question`, `.question_text`)
- **Dynamic loading**: If questions load dynamically, wait a moment for the extension to detect them
- **Custom Canvas themes**: Some Canvas customizations may affect question detection

### Answers Not Displaying

- Check the browser console for errors (Right-click → Inspect → Console tab)
- Verify that the API request completed successfully
- Try requesting the answer again

## Privacy and Security

- Your API key is stored securely using Chrome's sync storage (encrypted by Chrome)
- Question data is only sent to the Gemini API and is not stored permanently
- No analytics or tracking is performed by this extension
- The extension only activates on Canvas test pages

## API Usage and Costs

- This extension uses the Gemini API, which may have usage limits and costs
- Check [Google AI Studio pricing](https://ai.google.dev/pricing) for current rates
- The extension uses the `gemini-2.0-flash-exp` model by default
- Each question request counts as one API call

## Limitations

- The extension works best with text-based questions
- Questions with complex images or diagrams may not be fully analyzed
- The AI-generated answers are suggestions and should be verified
- This tool is intended for practice and study purposes only

## Development

### Project Structure

```
canvas-test-helper/
├── manifest.json              # Extension configuration
├── background/
│   └── service-worker.js     # Background service worker for API calls
├── content/
│   ├── content-script.js     # Content script for Canvas page interaction
│   └── content-styles.css    # Styles for injected UI elements
├── popup/
│   ├── popup.html            # Settings popup interface
│   ├── popup.js              # Popup logic
│   └── popup.css             # Popup styles
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

### Modifying the Extension

After making changes to the code:

1. Go to `chrome://extensions/`
2. Click the refresh icon on the Canvas Test Helper extension card
3. Reload any open Canvas test pages to see your changes

## License

This project is provided as-is for educational purposes.

## Disclaimer

This extension is not affiliated with, endorsed by, or sponsored by Instructure (Canvas) or Google. Use this tool responsibly and in accordance with your institution's academic integrity policies.

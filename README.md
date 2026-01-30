# Voice Assistant Setup

## Prerequisites
- Node.js installed
- Google Cloud account with Text-to-Speech API enabled
- Service account JSON key file

## Setup Steps

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Google Cloud Credentials
Place your Google Cloud service account JSON file in the project root and set:
```bash
export GOOGLE_APPLICATION_CREDENTIALS="./credentials.json"
```

### 3. Start Server
```bash
npm start
```

### 4. Open Frontend
Open `index.html` in Chrome/Edge browser

## Usage
1. Click "Start Listening" button
2. Speak your query
3. Bot responds with voice

## Demo Queries
- "nearest battery station" → Returns nearest station info
- "my last swap" → Returns swap history
- "check my balance" → Returns wallet balance
- "subscription status" → Returns plan info
- anything else → Fallback response

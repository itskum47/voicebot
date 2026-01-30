const express = require('express');
const cors = require('cors');
const textToSpeech = require('@google-cloud/text-to-speech');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const path = require('path');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Google TTS Client
const ttsClient = new textToSpeech.TextToSpeechClient();

// Google Gemini AI Client
const genAI = new GoogleGenerativeAI('AIzaSyC3AMIiOGmS3HR_7_9hQKDj15WDZohtqsM');
const model = genAI.getGenerativeModel({ model: 'gemini-1.0-pro' });

// Conversation history
const conversationHistory = [];

// Known user identifiers per session (in production: use session/database)
const knownIdentifiers = new Map();

// ────────────────────────────────
// INTENT DETECTION (KEYWORD-BASED)
// ────────────────────────────────

function detectIntent(text) {
  const lower = text.toLowerCase();
  
  if (lower.includes('nearest') || lower.includes('station') || 
      lower.includes('battery station') || lower.includes('pass mein') ||
      lower.includes('close by') || lower.includes('exchange center') ||
      lower.includes('swap near') || lower.includes('battry')) {
    return 'NEAREST_STATION';
  }
  
  if (lower.includes('swap') && (lower.includes('history') || lower.includes('last') || lower.includes('pichla'))) {
    return 'SWAP_HISTORY';
  }
  
  if (lower.includes('balance') || lower.includes('wallet') || 
      lower.includes('remaining') || lower.includes('kitna')) {
    return 'BALANCE_STATUS';
  }
  
  if (lower.includes('subscription') || lower.includes('plan') || 
      lower.includes('valid') || lower.includes('active')) {
    return 'SUBSCRIPTION_STATUS';
  }
  
  return 'FALLBACK';
}

// ────────────────────────────────
// IDENTIFIER EXTRACTION
// ────────────────────────────────

function extractIdentifier(text) {
  const lower = text.toLowerCase();
  
  // Priority 1: Explicit "driver id 123" or "driver 456"
  if (lower.includes('driver') || lower.includes('id')) {
    const numberMatch = text.match(/(?:driver|id)\s+(\d{3,8})/i);
    if (numberMatch) {
      return { type: 'driver_id', value: 'DRV' + numberMatch[1] };
    }
    
    const alphanumMatch = text.match(/\b(?:DRV|DRIVER)?\s*\d{3,8}\b/i);
    if (alphanumMatch) {
      return { type: 'driver_id', value: alphanumMatch[0].replace(/\s/g, '').toUpperCase() };
    }
  }
  
  // Priority 2: Just a number alone (when responding to driver ID request)
  // Match 3-8 digit numbers that are the only content
  const standaloneMatch = text.match(/^\s*\d{3,8}\s*$/);
  if (standaloneMatch) {
    return { type: 'driver_id', value: 'DRV' + standaloneMatch[0].trim() };
  }
  
  // Priority 3: Mobile number (10 digits with optional +91)
  const mobileMatch = text.match(/(?:\+91)?\s*\d{10}/);
  if (mobileMatch) {
    return { type: 'mobile_number', value: mobileMatch[0].replace(/\s/g, '') };
  }
  
  // Priority 4: Any number in the text (fallback)
  const anyNumberMatch = text.match(/\b\d{3,8}\b/);
  if (anyNumberMatch) {
    return { type: 'driver_id', value: 'DRV' + anyNumberMatch[0] };
  }
  
  return null;
}

function hasIdentifier(sessionId) {
  return knownIdentifiers.has(sessionId) && knownIdentifiers.get(sessionId) !== null;
}

function getDriverId(sessionId) {
  if (hasIdentifier(sessionId)) {
    const id = knownIdentifiers.get(sessionId);
    return id.value || null;
  }
  return null;
}

// ────────────────────────────────
// RESPONSE GENERATOR (GEMINI-BASED)
// ────────────────────────────────

async function generateResponse(intent, userText, sessionId) {
  // ALL INTENTS REQUIRE DRIVER ID
  // Check if driver ID exists for this session
  if (!hasIdentifier(sessionId)) {
    console.log('Driver ID required but not found. Requesting verification.');
    return 'pehle … driver id batao';
  }
  
  const driverId = getDriverId(sessionId);
  console.log(`Generating response for driver: ${driverId}`);
  
  const fallbacks = {
    'NEAREST_STATION': 'haan | smartcharge station | paanch kilometer',
    'SWAP_HISTORY': 'last swap | teen ghante pehle',
    'BALANCE_STATUS': 'wallet mein | teen sau rupaye',
    'SUBSCRIPTION_STATUS': 'monthly plan | active hai',
    'FALLBACK': 'samajh nahi aaya'
  };
  
  try {
    const historyContext = conversationHistory.slice(-3)
      .map(h => `User: ${h.user}\\nBot: ${h.bot}`)
      .join('\\n');
    
    const identifierInfo = `Driver ID: ${driverId} (VERIFIED)`;

    const prompt = `You are a PERSONALIZED voice assistant for battery swap drivers.

Each driver has unique data based on their driver ID.

detected_intent: ${intent}
user_utterance: "${userText}"
driver_id: ${driverId}
conversation_history:
${historyContext || 'None'}

VALIDATION:
If detected_intent == SWAP_HISTORY: Valid if asking about swap history, last swap
If detected_intent == BALANCE_STATUS: Valid if asking about wallet balance, money
If detected_intent == NEAREST_STATION: Valid if asking about nearest station location
If detected_intent == SUBSCRIPTION_STATUS: Valid if asking about subscription plan

If request does NOT match intent → Output: clarify | <what is unclear>

RESPONSE FORMAT (if valid):
Output SPOKEN TOKENS separated by |
<filler> | <core info> | <value>

Examples:
- last swap | teen ghante pehle
- wallet mein | teen sau rupaye  
- haan | smartcharge station | paanch kilometer
- plan active hai | march tak

IMPORTANT:
- Each driver has different data
- Responses are personalized to driver_id: ${driverId}
- Max 3 token segments
- No full sentences
- No greetings
- Spoken Hinglish only
- Output ONLY tokens separated by |`;

    const result = await model.generateContent(prompt);
    const tokens = result.response.text().trim();
    
    if (tokens.includes('|')) {
      return tokens.split('|').map(t => t.trim()).join(' … ');
    }
    
    return fallbacks[intent].split('|').map(t => t.trim()).join(' … ');
  } catch (error) {
    console.error('Gemini Error:', error.message);
    return fallbacks[intent].split('|').map(t => t.trim()).join(' … ');
  }
}

// ────────────────────────────────
// TEXT-TO-SPEECH (GOOGLE WAVENET)
// ────────────────────────────────

async function synthesizeSpeech(text) {
  try {
    // Check if credentials are set
    if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      console.warn('Google Cloud credentials not set. Using browser TTS fallback.');
      // Return empty buffer - frontend will handle it
      return Buffer.from([]);
    }

    const request = {
      input: { text: text },
      voice: {
        languageCode: 'hi-IN',
        name: 'hi-IN-Wavenet-A',
        ssmlGender: 'FEMALE'
      },
      audioConfig: {
        audioEncoding: 'MP3',
        speakingRate: 1.0,
        pitch: 0.0
      }
    };

    const [response] = await ttsClient.synthesizeSpeech(request);
    return response.audioContent;
  } catch (error) {
    console.error('TTS Error:', error.message);
    // Return empty buffer on error
    return Buffer.from([]);
  }
}

// ────────────────────────────────
// API ENDPOINT
// ────────────────────────────────

app.post('/process', async (req, res) => {
  try {
    const { text, sessionId = 'default' } = req.body;
    
    if (!text) {
      return res.status(400).json({ error: 'No text provided' });
    }

    console.log('Received:', text);
    console.log('Session ID:', sessionId);

    // Extract identifier from current utterance
    const identifier = extractIdentifier(text);
    if (identifier) {
      knownIdentifiers.set(sessionId, identifier);
      console.log('Identifier extracted:', identifier);
    }

    // Step 1: Detect intent (keyword-based)
    const intent = detectIntent(text);
    console.log('Intent:', intent);

    // Step 2: Generate response tokens with Gemini (validates identifiers)
    const responseText = await generateResponse(intent, text, sessionId);
    console.log('Response:', responseText);
    
    // Step 3: Update conversation history
    conversationHistory.push({
      user: text,
      bot: responseText,
      intent: intent,
      sessionId: sessionId
    });
    if (conversationHistory.length > 3) {
      conversationHistory.shift();
    }

    // Step 4: Convert to speech
    const audioContent = await synthesizeSpeech(responseText);

    // Step 5: Send response
    if (audioContent.length > 0) {
      // Send audio
      res.set({
        'Content-Type': 'audio/mpeg',
        'Content-Length': audioContent.length
      });
      res.send(audioContent);
    } else {
      // Send text response for browser TTS fallback
      res.json({ 
        text: responseText,
        intent: intent 
      });
    }

  } catch (error) {
    console.error('Server Error:', error);
    res.status(500).json({ error: 'Processing failed' });
  }
});

// Serve frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Start server
app.listen(PORT, () => {
  console.log(`Voice Assistant running on http://localhost:${PORT}`);
  console.log('Waiting for voice input...');
});

# DEMO SCRIPT

## What to Say → What Bot Replies

### Test 1: Nearest Station
**You say:** "Where is the nearest battery station?"
**Bot replies:** "SmartCharge station paanch kilometer door hai."
(SmartCharge station is 5 km away)

### Test 2: Swap History
**You say:** "Show me my last swap"
**Bot replies:** "Aapka last swap teen ghante pehle hua tha."
(Your last swap was 3 hours ago)

### Test 3: Balance Check
**You say:** "What is my wallet balance?"
**Bot replies:** "Aapke wallet mein teen sau rupees hain."
(You have 300 rupees in wallet)

### Test 4: Subscription Status
**You say:** "Is my subscription active?"
**Bot replies:** "Aapka monthly plan active hai abhi."
(Your monthly plan is active now)

### Test 5: Fallback
**You say:** "What is the weather today?"
**Bot replies:** "Main aapki madad nahi kar sakta."
(I cannot help you)

---

## Keyword Triggers

| Intent | Keywords |
|--------|----------|
| NEAREST_STATION | nearest, station, battery station, pass mein |
| SWAP_HISTORY | swap, last swap, history, pichla |
| BALANCE_STATUS | balance, wallet, remaining, kitna |
| SUBSCRIPTION_STATUS | subscription, plan, valid, active |
| FALLBACK | anything else |

---

## Troubleshooting

### Audio not playing?
- Check browser console for errors
- Verify Google Cloud credentials are set
- Ensure server is running on port 3000

### Speech recognition not working?
- Use Chrome or Edge (Safari doesn't support Web Speech API well)
- Allow microphone permissions
- Speak clearly in a quiet environment

### Server errors?
- Check `GOOGLE_APPLICATION_CREDENTIALS` environment variable
- Verify credentials.json file exists
- Check Google Cloud TTS API is enabled

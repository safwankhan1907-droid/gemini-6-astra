# Gemini 6 Astra

Full-stack real-time AI Chat Bot built with **Next.js**, **Tailwind CSS**, **Node.js**, **Express**, **Socket.io**, **MongoDB Atlas**, and **Gemini API (`gemini-3.5-flash-lite`)**.

## Features
- **JWT Authentication & User Profiles:** Sign up, sign in, customize display name, assistant name, and default mode.
- **5 Specialized Modes:** `</> Coding`, `📖 Study`, `₹ Financial Bot`, `💼 Professional Bot`, and `✦ Astra Bot`.
- **Real-Time WebSockets (`Socket.io`):** Live socket status, thinking indicator, and instant chat delivery.
- **Message Ratings (`👍` / `👎`):** Rate AI responses and persist ratings in MongoDB.
- **Rate Limiting:** Protected auth and API endpoints with `express-rate-limit`.

## Local Setup
1. **Backend (`backend/.env`):**
   ```env
   PORT=5000
   MONGO_URI=your_mongodb_atlas_uri
   JWT_SECRET=your_jwt_secret
   GEMINI_API_KEY=your_gemini_api_key
   CLIENT_URL=http://localhost:3000
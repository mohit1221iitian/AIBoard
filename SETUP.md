# AiBoard Setup Guide

## Current Status ✅
The app is now working correctly! All major issues have been resolved:
- ✅ Authentication context restored
- ✅ TypeScript compilation errors fixed
- ✅ ESLint configuration updated
- ✅ App builds successfully
- ✅ Development server running on localhost:3000
- ✅ API endpoints working correctly

## What You Need to Run the App

### 1. Required: OpenRouter API Key
To use the AI model comparison features, you need an OpenRouter API key:
1. Go to [https://openrouter.ai/keys](https://openrouter.ai/keys)
2. Sign up and get your API key
3. Create a `.env.local` file in the root directory with:
   ```
   OPENROUTER_API_KEY=your_actual_api_key_here
   ```

### 2. Optional: Supabase for User Authentication
For user login and personal history features:
1. Go to [https://supabase.com](https://supabase.com)
2. Create a free project
3. Get your project URL and anon key from Settings > API
4. Add to `.env.local`:
   ```
   NEXT_PUBLIC_SUPABASE_URL=your_project_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
   ```

## Running the App

### Development Mode
```bash
npm run dev
```
The app will be available at http://localhost:3000

### Production Build
```bash
npm run build
npm start
```

## Features Working
- ✅ AI model comparison with OpenRouter
- ✅ Speech-to-text input
- ✅ Text-to-speech output
- ✅ Drag-and-drop model reordering
- ✅ History storage (localStorage + optional Supabase)
- ✅ User authentication (when Supabase configured)
- ✅ Responsive design with dark/light themes
- ✅ Model selection dropdown with pricing info

## Troubleshooting

### If you get "Server missing OPENROUTER_API_KEY"
- Make sure you have a `.env.local` file with your OpenRouter API key
- Restart the development server after adding the key

### If authentication doesn't work
- Check that your Supabase environment variables are correct
- The app will work without Supabase (guest mode with localStorage history)

### If speech-to-text doesn't work
- Make sure you're using a supported browser (Chrome, Edge, Safari)
- Allow microphone access when prompted

## App Structure
- **Main Page**: `app/page.tsx` - AI comparison interface
- **API Routes**: 
  - `/api/compare` - Handles AI model requests
  - `/api/models` - Fetches available models from OpenRouter
- **Authentication**: `app/contexts/AuthContext.tsx` - User management
- **Components**: Login form, authentication debug tools
- **Styling**: Tailwind CSS with custom animations and themes

The app is now fully functional and ready for use! 🚀



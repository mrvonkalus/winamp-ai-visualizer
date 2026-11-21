# Deployment Instructions

**NOT EXECUTED — needs owner approval**

## Prerequisites

1. Install Vercel CLI: `npm i -g vercel`
2. Set up environment variables (optional AI API keys)

## Deploy Steps

### Option 1: Vercel Dashboard (Recommended)

1. Push code to GitHub repository
2. Visit https://vercel.com/new
3. Import your GitHub repository
4. Vercel will auto-detect Vite framework from `vercel.json`
5. (Optional) Add environment variables in Settings → Environment Variables:
   - `OPENAI_API_KEY`
   - `ANTHROPIC_API_KEY`
   - `GOOGLE_AI_KEY`
6. Click Deploy

### Option 2: Vercel CLI

1. Navigate to project root:
   ```bash
   cd /workspace/crow-hunt/kiroween/winamp-ai-visualizer
   ```

2. Login to Vercel:
   ```bash
   vercel login
   ```

3. Deploy (first time):
   ```bash
   vercel
   ```
   Follow prompts to set up project

4. Deploy to production:
   ```bash
   vercel --prod
   ```

5. (Optional) Set environment variables:
   ```bash
   vercel env add OPENAI_API_KEY
   vercel env add ANTHROPIC_API_KEY
   vercel env add GOOGLE_AI_KEY
   ```

## Post-Deployment

1. Test the public URL
2. Verify API endpoint: `https://your-domain.vercel.app/api/summon`
3. Test summon functionality in the UI
4. Check function logs in Vercel dashboard if issues occur

## Notes

- Without API keys, the app falls back to offline deterministic generation
- Function timeout is set to 30 seconds in `vercel.json`
- Security headers are configured for microphone access and XSS protection
- Keep `.kiro/` directory committed (required for hackathon judging)

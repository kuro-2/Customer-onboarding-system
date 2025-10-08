# Cus-onboarding Application

## Setup Instructions

1. **Create a Supabase project:**
   - Go to [Supabase](https://supabase.com/) and create a new project
   - Note your project URL and anon key from the project settings

2. **Configure environment variables:**
   - Copy `.env.example` to `.env`:
     ```bash
     cp .env.example .env
     ```
   - Update the `.env` file with your Supabase credentials:
     ```bash
     VITE_SUPABASE_URL=https://your-project-ref.supabase.co
     VITE_SUPABASE_ANON_KEY=your-anon-key-here
     ```

3. **Install dependencies:**
   ```bash
   npm install
   ```

4. **Run the development server:**
   ```bash
   npm run dev
   ```

## Deployment to Netlify

### Prerequisites
1. A Netlify account (sign up at [netlify.com](https://netlify.com) if you don't have one)
2. A GitHub, GitLab, or Bitbucket account to connect with Netlify

### Deployment Options

#### Option 1: Deploy with Git (Recommended)
1. Push your code to a Git repository (GitHub, GitLab, or Bitbucket)
2. Log in to your Netlify account
3. Click "New site from Git"
4. Connect your Git provider and select your repository
5. Configure the deployment settings:
   - Build command: `npm run build`
   - Publish directory: `dist`
6. Add environment variables in the Netlify UI:
   - `VITE_SUPABASE_URL` = your Supabase project URL
   - `VITE_SUPABASE_ANON_KEY` = your Supabase anon key
7. Click "Deploy site"

#### Option 2: Deploy Manually
1. Build your project locally:
   ```bash
   npm run build
   ```
2. Install the Netlify CLI:
   ```bash
   npm install -g netlify-cli
   ```
3. Log in to Netlify:
   ```bash
   netlify login
   ```
4. Deploy your site:
   ```bash
   netlify deploy
   ```
5. Choose "Create & configure a new site"
6. Set the publish directory to `dist`
7. Add environment variables using the Netlify dashboard after deployment

### Environment Variables in Netlify
After deployment, you must set your environment variables in the Netlify dashboard:
1. Go to your site settings in Netlify
2. Navigate to "Build & deploy" → "Environment"
3. Add the following variables:
   - `VITE_SUPABASE_URL` = your Supabase project URL
   - `VITE_SUPABASE_ANON_KEY` = your Supabase anon key

### Custom Domain (Optional)
1. In your Netlify site settings, go to "Domain management"
2. Add your custom domain
3. Follow the instructions to configure DNS settings with your domain provider

## Supabase Configuration

The application uses environment variables for Supabase configuration. These are loaded at build time and are required for the application to function properly.

### Required Environment Variables

- `VITE_SUPABASE_URL`: Your Supabase project URL (e.g., `https://your-project-ref.supabase.co`)
- `VITE_SUPABASE_ANON_KEY`: Your Supabase anon key (JWT token)

### How to Get Your Supabase Credentials

1. Go to your [Supabase Dashboard](https://app.supabase.com/)
2. Select your project
3. Go to Project Settings → API
4. Copy the Project URL and Project API keys (use the `anon` `public` key)

### Security Notes

- Never commit your `.env` file to version control
- The `.env.example` file shows the expected format without exposing actual credentials
- Environment variables prefixed with `VITE_` are exposed to the client-side code

## Troubleshooting

### Common Issues

1. **"AuthProvider: Loading timeout reached" Error:**
   - Check your internet connection
   - Verify your Supabase URL and anon key in the `.env` file
   - Make sure you're not using placeholder values
   - Check the browser console for detailed error messages

2. **Invalid Supabase Configuration:**
   - Ensure your Supabase URL follows the format: `https://your-project-ref.supabase.co`
   - Verify your anon key is correct

3. **Network Connectivity Issues:**
   - Check if you're behind a firewall or proxy
   - Try accessing the Supabase URL directly in your browser

### Running Diagnostics

To run the built-in diagnostics tools:

1. **Complete Application Diagnosis:**
   ```bash
   npm run dev
   ```
   Then check the browser console for diagnostic output.

2. **Manual Diagnosis:**
   You can also run specific diagnostic files:
   - `src/diagnose-auth-flow.ts` - Auth flow diagnosis
   - `src/diagnose-network.ts` - Network connectivity diagnosis
   - `src/diagnose-complete.ts` - Complete application diagnosis

### Database Setup

Make sure your Supabase database has the required tables. Run the SQL migrations in the `supabase/migrations` directory:

1. Go to your Supabase project dashboard
2. Navigate to SQL Editor
3. Run the migration files from the `supabase/migrations` directory

## Development

### Available Scripts

- `npm run dev` - Start the development server
- `npm run build` - Build for production
- `npm run preview` - Preview the production build
- `npm run lint` - Run ESLint
- `npm run typecheck` - Run TypeScript type checking

### Project Structure

```
src/
├── components/     # React components
├── hooks/          # Custom React hooks
├── lib/            # Library files (Supabase client)
├── utils/          # Utility functions
├── App.tsx         # Main App component
├── main.tsx        # Entry point
└── ...             # Other files
```
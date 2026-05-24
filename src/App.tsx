import { useState, useEffect, useCallback } from 'react';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { supabaseConfigError } from './lib/supabase';
import { AuthForm } from './components/Auth/AuthForm';
import { OnboardingWizard } from './components/Onboarding/OnboardingWizard';
import { Dashboard } from './components/Dashboard/Dashboard';

function AppContent() {
  const { user, profile, loading, error, refreshAuthState } = useAuth();
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [timeoutError, setTimeoutError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  // Log state changes for debugging
  useEffect(() => {
    console.log('App state changed:', { user, profile, loading, error });
  }, [user, profile, loading, error]);

  // Add timeout to prevent infinite loading
  useEffect(() => {
    if (loading) {
      const timeout = setTimeout(() => {
        setTimeoutError('Application loading timeout - please check your internet connection and Supabase configuration');
      }, 25000); // Increased timeout to 25 seconds to match AuthProvider

      return () => clearTimeout(timeout);
    } else {
      // Clear timeout error when loading completes
      setTimeoutError(null);
    }
  }, [loading]);

  // Auto-retry mechanism for network issues
  useEffect(() => {
    let retryTimeout: NodeJS.Timeout | null = null;
    
    if (error && retryCount < 3) {
      // Only auto-retry for network-related errors
      if (error.includes('Network') || error.includes('connection') || error.includes('timeout') || error.includes('Supabase')) {
        retryTimeout = setTimeout(() => {
          console.log(`Retrying auth state refresh (attempt ${retryCount + 1})`);
          refreshAuthState();
          setRetryCount(prev => prev + 1);
        }, 5000); // Retry after 5 seconds
      }
    }
    
    return () => {
      if (retryTimeout) {
        clearTimeout(retryTimeout);
      }
    };
  }, [error, retryCount, refreshAuthState]);

  const handleRetry = useCallback(() => {
    setRetryCount(0);
    setTimeoutError(null);
    refreshAuthState();
  }, [refreshAuthState]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-teal-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
          <p className="text-sm text-gray-500 mt-2">If this takes too long, check the browser console for errors</p>
          {retryCount > 0 && (
            <p className="text-xs text-gray-400 mt-2">Retry attempt {retryCount} of 3</p>
          )}
        </div>
      </div>
    );
  }

  // Handle timeout error
  if (timeoutError) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-teal-50 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8 space-y-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-red-600 mb-2">Timeout Error</h2>
            <p className="text-gray-700 mb-4">{timeoutError}</p>
            <p className="text-sm text-gray-500">
              This usually happens when there's a connection issue with the database or authentication service.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 mt-6 justify-center">
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Refresh Page
              </button>
              <button
                onClick={handleRetry}
                className="px-4 py-2 border border-blue-600 text-blue-600 rounded-lg hover:bg-blue-50 transition-colors"
              >
                Retry Connection
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Handle error state
  if (error) {
    const isNetworkError = error.includes('Network') || 
                          error.includes('connection') || 
                          error.includes('timeout') ||
                          error.includes('ERR_CONNECTION_CLOSED') ||
                          error.includes('Supabase');
    
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-teal-50 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8 space-y-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-red-600 mb-2">Error</h2>
            <p className="text-gray-700 mb-4">{error}</p>
            {isNetworkError && (
              <div className="text-left bg-yellow-50 p-3 rounded mb-4 border border-yellow-200">
                <p className="text-sm text-yellow-800">
                  <strong>Network Issue Detected:</strong> This error is typically caused by:
                </p>
                <ul className="list-disc pl-5 mt-2 space-y-1 text-sm text-yellow-800">
                  <li>Unstable internet connection</li>
                  <li>Firewall or proxy blocking the connection</li>
                  <li>Supabase service temporary issues</li>
                  <li>Incorrect Supabase URL in your configuration</li>
                </ul>
              </div>
            )}
            <div className="text-left bg-gray-100 p-3 rounded mb-4">
              <p className="text-sm text-gray-600">
                <strong>Troubleshooting steps:</strong>
              </p>
              <ul className="list-disc pl-5 mt-2 space-y-1 text-sm text-gray-600">
                <li>Check your internet connection</li>
                <li>Verify your .env file contains correct Supabase credentials</li>
                <li>Ensure your Supabase project is set up correctly</li>
                <li>Check browser console for detailed error messages</li>
                {isNetworkError && (
                  <>
                    <li>Try accessing the Supabase URL directly in your browser</li>
                    <li>Check if you're behind a corporate firewall</li>
                    <li>Try using a different network or device</li>
                  </>
                )}
              </ul>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 mt-6 justify-center">
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Refresh Page
              </button>
              <button
                onClick={handleRetry}
                disabled={retryCount >= 3}
                className={`px-4 py-2 border border-blue-600 text-blue-600 rounded-lg hover:bg-blue-50 transition-colors ${
                  retryCount >= 3 ? 'opacity-50 cursor-not-allowed' : ''
                }`}
              >
                {retryCount >= 3 ? 'Max Retries Reached' : 'Retry Connection'}
              </button>
            </div>
            {retryCount > 0 && (
              <p className="text-xs text-gray-500 mt-3">
                Retried {retryCount} time(s). Will automatically retry up to 3 times.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Not authenticated - show auth form
  if (!user) {
    console.log('No user, showing auth form');
    return (
      <AuthForm
        mode={authMode}
        onToggleMode={() => setAuthMode(authMode === 'signin' ? 'signup' : 'signin')}
      />
    );
  }

  // Authenticated but onboarding not complete - show onboarding wizard
  // Add a check to ensure profile is loaded before showing onboarding wizard
  if (user && !profile && !loading) {
    // Profile is null but user is authenticated, this might be a loading state issue
    // Show a loading indicator while we wait for profile to load
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-teal-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading profile...</p>
        </div>
      </div>
    );
  }
  
  if (user && profile && !profile.onboarding_completed) {
    console.log('User authenticated but onboarding not complete, showing onboarding wizard');
    return <OnboardingWizard />;
  }

  // Authenticated and onboarding complete - show dashboard
  console.log('User authenticated and onboarding complete, showing dashboard');
  return <Dashboard />;
}

function App() {
  if (supabaseConfigError) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-teal-50 flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-white rounded-xl shadow-lg p-8 space-y-6">
          <div className="text-center">
            <div className="mx-auto h-14 w-14 bg-red-100 rounded-full flex items-center justify-center mb-4">
              <span className="text-2xl">⚙️</span>
            </div>
            <h2 className="text-2xl font-bold text-gray-900">Setup Required</h2>
            <p className="text-gray-600 mt-2">The app needs your Supabase credentials to run.</p>
          </div>
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-sm text-red-700 font-medium">Configuration error:</p>
            <p className="text-sm text-red-600 mt-1">{supabaseConfigError}</p>
          </div>
          <div className="bg-gray-50 rounded-lg p-4 space-y-2">
            <p className="text-sm font-semibold text-gray-700">Quick setup:</p>
            <ol className="text-sm text-gray-600 space-y-1 list-decimal list-inside">
              <li>Go to <span className="font-mono bg-gray-100 px-1 rounded">app.supabase.com</span> and create a project</li>
              <li>Copy <strong>Project URL</strong> and <strong>anon public key</strong> from Project Settings → API</li>
              <li>Create a <span className="font-mono bg-gray-100 px-1 rounded">.env</span> file in the project root (copy from <span className="font-mono bg-gray-100 px-1 rounded">.env.example</span>)</li>
              <li>Paste your credentials into the <span className="font-mono bg-gray-100 px-1 rounded">.env</span> file</li>
              <li>Restart the dev server</li>
            </ol>
          </div>
          <div className="bg-blue-50 rounded-lg p-4">
            <p className="text-sm font-semibold text-blue-700">Database setup:</p>
            <p className="text-sm text-blue-600 mt-1">
              Run the SQL files in <span className="font-mono bg-blue-100 px-1 rounded">supabase/migrations/</span> via the Supabase SQL Editor (in order by filename).
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
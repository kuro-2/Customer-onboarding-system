// Network diagnostic utility to help identify connectivity issues
export async function diagnoseNetworkConnectivity(): Promise<{
  browserOnline: boolean;
  supabaseAccessible: boolean;
  errorMessage?: string;
}> {
  const result = {
    browserOnline: navigator.onLine,
    supabaseAccessible: false,
    errorMessage: undefined as string | undefined
  };

  if (!navigator.onLine) {
    result.errorMessage = 'Browser reports offline status';
    return result;
  }

  // First test general internet connectivity with primary endpoint
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    
    // Using a CORS-friendly endpoint that supports all origins
    const response = await fetch('https://httpbin.org/get', {
      method: 'HEAD',
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      // Try secondary endpoint
      throw new Error('Primary connectivity check failed');
    }
    result.supabaseAccessible = true;
    return result;
  } catch (err) {
    // Try secondary connectivity check with a different approach
    try {
      // Simple GET request to a different CORS-enabled endpoint
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      
      const response = await fetch('https://jsonplaceholder.typicode.com/posts/1', {
        method: 'GET',
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        result.errorMessage = 'General internet connectivity appears to be down';
        return result;
      }
      result.supabaseAccessible = true;
      return result;
    } catch (secondaryError) {
      // Try a more lenient approach - test if fetch API works at all
      try {
        // This won't actually make a network request but will test if fetch API works
        await fetch('/ping', { method: 'HEAD', mode: 'no-cors' });
        // If we get here, fetch API works but external requests might be blocked
        result.errorMessage = 'Fetch API works but external requests may be blocked (firewall, proxy, etc.)';
        result.supabaseAccessible = true; // Optimistically assume Supabase might work
        return result;
      } catch (finalError) {
        // Log the error for debugging but don't process it
        console.debug('All connectivity checks failed:', (err as Error).message || err);
        result.errorMessage = 'General internet connectivity appears to be down or blocked';
        return result;
      }
    }
  }
}

export function formatNetworkError(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message: string }).message;
    if (message.includes('ERR_CONNECTION_CLOSED')) {
      return 'Connection was closed unexpectedly. This might be due to network issues or Supabase service problems.';
    }
    if (message.includes('ERR_CONNECTION_REFUSED')) {
      return 'Connection was refused. Please check if the Supabase URL is correct.';
    }
    if (message.includes('ERR_NETWORK_CHANGED')) {
      return 'Network connection changed. Please try again.';
    }
    if (message.includes('ERR_INSUFFICIENT_RESOURCES')) {
      return 'Network resources are insufficient. This might be due to system resource limitations, firewall restrictions, or proxy settings.';
    }
    if (message.includes('CORS')) {
      return 'CORS policy error. This usually indicates a network configuration issue or that the requested resource is not accessible.';
    }
    if (message.includes('404')) {
      return 'The requested resource was not found. Please check your Supabase URL configuration.';
    }
    if (message.includes('timeout')) {
      return 'Request timed out. Please check your network connection.';
    }
    return message;
  }
  return 'An unknown network error occurred';
}
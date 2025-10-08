// Comprehensive network and Supabase diagnostic tool
import { supabase } from './lib/supabase';

async function diagnoseCompleteNetwork() {
  console.log('=== COMPLETE NETWORK AND SUPABASE DIAGNOSTIC ===');
  
  try {
    // Test 1: Browser online status
    console.log('1. Browser online status:', navigator.onLine);
    
    // Test 2: Environment variables
    console.log('2. Environment variables:');
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
    
    console.log('   VITE_SUPABASE_URL:', supabaseUrl ? 'SET' : 'NOT SET');
    console.log('   VITE_SUPABASE_ANON_KEY:', supabaseAnonKey ? 'SET' : 'NOT SET');
    
    if (!supabaseUrl || !supabaseAnonKey) {
      console.error('   ❌ Missing environment variables');
      return;
    }
    
    // Test 3: Supabase client initialization
    console.log('3. Supabase client initialization:');
    if (!supabase) {
      console.error('   ❌ Supabase client not initialized');
      return;
    }
    console.log('   ✅ Supabase client initialized');
    
    // Test 4: Network connectivity tests
    console.log('4. Network connectivity tests:');
    
    // Test 4a: Basic connectivity
    try {
      const response = await fetch('https://httpbin.org/get', { method: 'HEAD' });
      console.log('   ✅ Basic internet connectivity: OK');
    } catch (error) {
      console.error('   ❌ Basic internet connectivity failed:', error);
    }
    
    // Test 4b: JSONPlaceholder test
    try {
      const response = await fetch('https://jsonplaceholder.typicode.com/posts/1');
      console.log('   ✅ JSONPlaceholder connectivity: OK');
    } catch (error) {
      console.error('   ❌ JSONPlaceholder connectivity failed:', error);
    }
    
    // Test 4c: Supabase REST API test (correct way to test Supabase connectivity)
    try {
      // Test the REST API endpoint which should be accessible
      const response = await fetch(`${supabaseUrl}/rest/v1/`, { 
        method: 'GET',
        headers: {
          'apikey': supabaseAnonKey,
          'Authorization': `Bearer ${supabaseAnonKey}`
        }
      });
      console.log('   ✅ Supabase REST API connectivity: OK (Status:', response.status, ')');
    } catch (error) {
      console.error('   ❌ Supabase REST API connectivity failed:', error);
    }
    
    // Test 5: Supabase authentication test
    console.log('5. Supabase authentication test:');
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        console.error('   ❌ Supabase auth test failed:', error);
      } else {
        console.log('   ✅ Supabase auth test successful');
        console.log('   Session exists:', !!data.session);
      }
    } catch (error) {
      console.error('   ❌ Supabase auth test failed with exception:', error);
    }
    
    // Test 6: Database connectivity test
    console.log('6. Database connectivity test:');
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id')
        .limit(1);
        
      if (error && error.code !== 'PGRST116') {
        console.error('   ❌ Database connectivity test failed:', error);
      } else {
        console.log('   ✅ Database connectivity test successful');
        console.log('   Profiles table accessible');
      }
    } catch (error) {
      console.error('   ❌ Database connectivity test failed with exception:', error);
    }
    
    console.log('=== DIAGNOSTIC COMPLETE ===');
    
  } catch (error) {
    console.error('❌ Diagnostic failed:', error);
  }
}

// Run the diagnostic
diagnoseCompleteNetwork();

export default diagnoseCompleteNetwork;
// Test Supabase connection
import { supabase } from './lib/supabase';

async function testSupabaseConnection() {
  console.log('=== Supabase Connection Test ===');
  
  try {
    // Test 1: Check if we can get the Supabase URL
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    console.log('Supabase URL:', supabaseUrl);
    
    // Test 2: Check if Supabase client is initialized
    if (!supabase) {
      console.error('❌ Supabase client not initialized');
      return;
    }
    console.log('✅ Supabase client initialized');
    
    // Test 3: Try to get session
    console.log('Testing session retrieval...');
    const { data, error } = await supabase.auth.getSession();
    
    if (error) {
      console.error('❌ Session retrieval failed:', error);
      return;
    }
    
    console.log('✅ Session retrieval successful');
    console.log('Session data:', !!data.session ? 'Session exists' : 'No session');
    
    // Test 4: Try a simple database query
    console.log('Testing database connectivity...');
    const { data: tables, error: dbError } = await supabase
      .from('profiles')
      .select('id')
      .limit(1);
      
    if (dbError) {
      console.error('❌ Database query failed:', dbError);
      // This might be expected if the table doesn't exist or RLS policies prevent access
      console.log('Note: Database query failure might be due to missing tables or RLS policies');
    } else {
      console.log('✅ Database query successful');
      console.log('Profiles table accessible');
    }
    
    console.log('=== Supabase Connection Test Complete ===');
  } catch (error) {
    console.error('❌ Supabase connection test failed:', error);
  }
}

// Run the test
testSupabaseConnection();

export {};
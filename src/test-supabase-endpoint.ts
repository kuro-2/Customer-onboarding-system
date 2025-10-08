// Test Supabase endpoint connectivity correctly
async function testSupabaseEndpoint() {
  console.log('=== Supabase Endpoint Test ===');
  
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  
  if (!supabaseUrl || !supabaseAnonKey) {
    console.error('❌ Missing Supabase environment variables');
    return;
  }
  
  console.log('Supabase URL:', supabaseUrl);
  
  // Test 1: REST API endpoint (correct way)
  try {
    console.log('Testing Supabase REST API endpoint...');
    const response = await fetch(`${supabaseUrl}/rest/v1/`, { 
      method: 'GET',
      headers: {
        'apikey': supabaseAnonKey,
        'Authorization': `Bearer ${supabaseAnonKey}`
      }
    });
    console.log('✅ REST API test result:', response.status);
  } catch (error) {
    console.error('❌ REST API test failed:', error);
  }
  
  // Test 2: Auth endpoint
  try {
    console.log('Testing Supabase Auth endpoint...');
    const response = await fetch(`${supabaseUrl}/auth/v1/settings`, { 
      method: 'GET',
      headers: {
        'apikey': supabaseAnonKey
      }
    });
    console.log('✅ Auth endpoint test result:', response.status);
  } catch (error) {
    console.error('❌ Auth endpoint test failed:', error);
  }
  
  console.log('=== Supabase Endpoint Test Complete ===');
}

// Run the test
testSupabaseEndpoint();

export {};
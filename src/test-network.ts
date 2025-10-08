// Comprehensive network diagnostic test
async function testNetworkConnectivity() {
  console.log('=== Network Connectivity Test ===');
  
  // Test 1: Browser online status
  console.log('Browser online status:', navigator.onLine);
  
  // Test 2: Basic fetch test
  try {
    console.log('Testing basic fetch to httpbin.org...');
    const response = await fetch('https://httpbin.org/get', { 
      method: 'HEAD',
      mode: 'no-cors' // This might help with CORS issues
    });
    console.log('✅ Basic fetch test result:', response.status);
  } catch (error) {
    console.error('❌ Basic fetch test failed:', error);
  }
  
  // Test 3: Test with timeout
  try {
    console.log('Testing fetch with timeout...');
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    
    const response = await fetch('https://httpbin.org/get', {
      method: 'HEAD',
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    console.log('✅ Fetch with timeout result:', response.status);
  } catch (error) {
    console.error('❌ Fetch with timeout failed:', error);
  }
  
  // Test 4: Test localhost connectivity
  try {
    console.log('Testing localhost connectivity...');
    const response = await fetch('/ping', { 
      method: 'HEAD',
      mode: 'no-cors'
    });
    console.log('✅ Localhost test result:', response.status);
  } catch (error) {
    console.error('❌ Localhost test failed:', error);
  }
  
  console.log('=== Network Connectivity Test Complete ===');
}

// Run the test
testNetworkConnectivity();

export {};
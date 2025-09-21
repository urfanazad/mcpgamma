// test-client.js
console.log('Testing MCP SDK imports...');

try {
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
  console.log('✅ Client import successful');
  
  const client = new Client(
    { name: "test", version: "1.0.0" }, 
    { capabilities: {} }
  );
  console.log('✅ Client creation successful');
  
  // Test Zod import
  const { z } = await import('zod');
  console.log('✅ Zod import successful');
  
  // Test a simple schema
  const testSchema = z.object({ name: z.string() });
  const result = testSchema.parse({ name: "test" });
  console.log('✅ Zod parsing works');
  
} catch (error) {
  console.error('❌ Test failed:', error.message);
  console.error('Full error:', error);
}

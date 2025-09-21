// Test if the SDK imports work
console.log('Testing MCP SDK imports...');

try {
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
  console.log('✅ Client import successful');
    
  const { StdioClientTransport } = await import('@modelcontextprotocol/sdk/client/stdio.js');
  console.log('✅ Transport import successful');
    
  // Test zod
  const { z } = await import('zod');
  console.log('✅ Zod import successful');
    
  // Test creating a client (without connecting)
  const client = new Client(
    { name: "test", version: "1.0.0" },
    { capabilities: {} }
  );
  console.log('✅ Client creation successful');
    
} catch (error) {
  console.error('❌ Import failed:', error.message);
  console.error('Full error:', error);
}

console.log('Starting Gamma MCP client...');

try {
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
  console.log('✅ Client import successful');

  const { StdioClientTransport } = await import('@modelcontextprotocol/sdk/client/stdio.js');
  console.log('✅ Transport import successful');

  const transport = new StdioClientTransport({
    command: 'node',
    args: ['dist/gamma-server.js'],
    options: {
      env: { ...process.env },
      cwd: process.cwd()
    }
  });

  const client = new Client(
    { name: "gamma-client", version: "1.0.0" },
    { capabilities: {} }
  );

  console.log('Connecting to Gamma server...');
  await client.connect(transport);
  console.log('✅ Connected!');

  // List available tools
  const toolsResult = await client.request(
    { method: "tools/list" },
    {}
  );
  console.log('📋 Available tools:', toolsResult);

  // Call each tool with example arguments
  for (const tool of toolsResult.tools) {
    console.log(`\nCalling tool: ${tool.name}`);

    let args = {};
    switch (tool.name) {
      case 'create_presentation':
        args = {
          title: "Sample Presentation",
          slides: [
            { title: "Intro", content: "Welcome to the presentation" },
            { title: "Content", content: "Here is some content" }
          ],
          template: "professional"
        };
        break;

      case 'get_presentation':
        args = { id: "example-presentation-id" };
        break;

      case 'list_templates':
        args = {};
        break;

      default:
        console.log(`No example args for tool ${tool.name}, skipping call.`);
        continue;
    }

    try {
      const response = await client.request(
        { method: "tools/call" },
        {
          name: tool.name,
          arguments: args
        }
      );
      console.log(`Result for ${tool.name}:`, response);
    } catch (callError) {
      console.error(`Error calling tool ${tool.name}:`, callError.message);
    }
  }

  await client.close();
  console.log('🔌 Connection closed');

} catch (error) {
  console.error('❌ Error:', error.message);
  console.error('Full error:', error);
}

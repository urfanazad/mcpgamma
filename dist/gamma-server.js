// gamma-client.js
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

async function testImports() {
  console.log('🧪 Testing MCP SDK imports...');
  
  try {
    // Test Client import
    const { Client: TestClient } = await import('@modelcontextprotocol/sdk/client/index.js');
    console.log('✅ Client import successful');
    
    // Test Transport import
    const { StdioClientTransport: TestTransport } = await import('@modelcontextprotocol/sdk/client/stdio.js');
    console.log('✅ Transport import successful');
    
    // Test Zod import
    const { z } = await import('zod');
    console.log('✅ Zod import successful');
    
    // Test client creation
    const testClient = new TestClient(
      { name: "test", version: "1.0.0" },
      { capabilities: {} }
    );
    console.log('✅ Client creation successful');
    
    return true;
  } catch (error) {
    console.error('❌ Import test failed:', error.message);
    console.error('Full error:', error);
    return false;
  }
}

async function main() {
  console.log('🚀 Starting Gamma MCP client...');
  
  // Test imports first
  const importsWork = await testImports();
  if (!importsWork) {
    console.error('💡 Hint: Run "npm install" with the fixed package.json first');
    process.exit(1);
  }
  
  try {
    // Create transport to connect to Gamma server
    const transport = new StdioClientTransport({
      command: 'node',
      args: ['dist/gamma-server.js'],
      options: {
        env: { ...process.env },
        cwd: process.cwd()
      }
    });

    // Create client
    const client = new Client(
      { 
        name: "gamma-client", 
        version: "1.0.0" 
      },
      { 
        capabilities: {
          tools: {}
        }
      }
    );

    console.log('🔌 Connecting to Gamma server...');
    await client.connect(transport);
    console.log('✅ Connected successfully!');

    // List available tools
    console.log('\n📋 Fetching available tools...');
    const toolsResult = await client.listTools();
    console.log(`Found ${toolsResult.tools.length} tools:`, 
      toolsResult.tools.map(t => t.name).join(', ')
    );

    // Test each tool
    for (const tool of toolsResult.tools) {
      console.log(`\n🔧 Testing tool: ${tool.name}`);
      console.log(`   Description: ${tool.description}`);

      let args = {};
      switch (tool.name) {
        case 'create_presentation':
          args = {
            title: "Test Presentation",
            slides: [
              { 
                title: "Welcome", 
                content: "This is a test presentation created by the MCP client" 
              },
              { 
                title: "Features", 
                content: "Testing the Gamma API integration through MCP" 
              },
              { 
                title: "Conclusion", 
                content: "MCP client is working correctly!" 
              }
            ],
            template: "professional"
          };
          console.log('   Creating test presentation...');
          break;

        case 'get_presentation':
          // Skip this as we need a real presentation ID
          console.log('   ⏭️  Skipping get presentation test (requires real ID)');
          continue;

        case 'list_templates':
          args = {};
          console.log('   Fetching available templates...');
          break;

        default:
          console.log(`   ⚠️  No test case for tool ${tool.name}`);
          continue;
      }

      try {
        const response = await client.callTool({
          name: tool.name,
          arguments: args
        });
        
        console.log(`   ✅ Success! Response received`);
        
        // Log useful parts of the response
        if (response.result) {
          if (response.result.success) {
            console.log('   📄 Operation completed successfully');
          }
          if (response.result.presentation) {
            console.log('   🎯 Presentation created/retrieved');
          }
          if (Array.isArray(response.result)) {
            console.log(`   📋 Received ${response.result.length} items`);
          }
        }
        
      } catch (callError) {
        console.error(`   ❌ Error calling ${tool.name}:`, callError.message);
        
        // Provide specific guidance for common errors
        if (callError.message.includes('GAMMA_API_KEY')) {
          console.error('   💡 Hint: Check your GAMMA_API_KEY in the .env file');
        } else if (callError.message.includes('401') || callError.message.includes('403')) {
          console.error('   💡 Hint: API key might be invalid or expired');
        } else if (callError.message.includes('network') || callError.message.includes('ENOTFOUND')) {
          console.error('   💡 Hint: Check your internet connection and Gamma API URL');
        }
      }
    }

    console.log('\n🔌 Closing connection...');
    await client.close();
    console.log('✅ Client shutdown complete');

  } catch (error) {
    console.error('❌ Client Error:', error.message);
    
    if (error.code) {
      console.error('Error code:', error.code);
    }
    
    // Specific error guidance
    if (error.message.includes('ENOENT')) {
      console.error('\n💡 Hint: Make sure you\'ve built the server with "npm run build"');
    } else if (error.message.includes('resultSchema.parse')) {
      console.error('\n💡 Hint: This is the schema parsing error - update your dependencies');
    }
    
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Received interrupt signal, shutting down...');
  process.exit(0);
});

main().catch((error) => {
  console.error('💥 Unhandled error:', error);
  process.exit(1);
});
// onedrive-client.js
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

async function main() {
  console.log('🚀 Starting OneDrive MCP client...');
    
  try {
    // Create transport to connect to the server
    const transport = new StdioClientTransport({
      command: 'node',
      args: ['dist/onedrive-server.js'],
      options: {
        env: { ...process.env },
        cwd: process.cwd()
      }
    });

    // Create client with proper initialization
    const client = new Client(
      { 
        name: "onedrive-client", 
        version: "1.0.0" 
      },
      { 
        capabilities: {
          tools: {}
        }
      }
    );

    console.log('🔌 Connecting to OneDrive server...');
    await client.connect(transport);
    console.log('✅ Connected successfully!');

    // Test connection by listing available tools
    console.log('\n📋 Fetching available tools...');
    const toolsResult = await client.listTools();
    console.log(`Found ${toolsResult.tools.length} tools:`, 
      toolsResult.tools.map(t => t.name).join(', ')
    );

    // Test each tool with proper error handling
    for (const tool of toolsResult.tools) {
      console.log(`\n🔧 Testing tool: ${tool.name}`);
      console.log(`   Description: ${tool.description}`);

      let args = {};
      switch (tool.name) {
        case 'search_transcripts':
          args = { query: 'meeting' };
          console.log('   Searching for meeting transcripts...');
          break;
        case 'download_file':
          // Skip this test as we need a real file ID
          console.log('   ⏭️  Skipping download test (requires real file ID)');
          continue;
        case 'list_recent_files':
          args = { days: 7 };
          console.log('   Listing files from last 7 days...');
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
        
        console.log(`   ✅ Success! Response type: ${typeof response.result}`);
        
        // Pretty print the result
        if (response.result && typeof response.result === 'object') {
          if (response.result.files) {
            console.log(`   📁 Found ${response.result.files.length} files`);
          } else if (response.result.found !== undefined) {
            console.log(`   🔍 Found ${response.result.found} transcripts`);
          }
        }
        
      } catch (callError) {
        console.error(`   ❌ Error calling ${tool.name}:`, callError.message);
        
        // Log more details for debugging
        if (callError.code) {
          console.error(`   Error code: ${callError.code}`);
        }
      }
    }

    console.log('\n🔌 Closing connection...');
    await client.close();
    console.log('✅ Client shutdown complete');

  } catch (error) {
    console.error('❌ Client Error:', error.message);
    
    // More detailed error logging
    if (error.code) {
      console.error('Error code:', error.code);
    }
    if (error.stack) {
      console.error('Stack trace:', error.stack);
    }
    
    // Specific error guidance
    if (error.message.includes('ENOENT')) {
      console.error('\n💡 Hint: Make sure you\'ve built the server with "npm run build"');
    } else if (error.message.includes('resultSchema.parse')) {
      console.error('\n💡 Hint: This is the schema parsing error - make sure you\'ve updated to the fixed package.json');
    } else if (error.message.includes('AZURE_')) {
      console.error('\n💡 Hint: Check your Azure credentials in the .env file');
    }
    
    process.exit(1);
  }
}

// Add graceful shutdown handling
process.on('SIGINT', () => {
  console.log('\n🛑 Received interrupt signal, shutting down gracefully...');
  process.exit(0);
});

process.on('uncaughtException', (error) => {
  console.error('💥 Uncaught Exception:', error);
  process.exit(1);
});

main().catch((error) => {
  console.error('💥 Unhandled promise rejection:', error);
  process.exit(1);
});
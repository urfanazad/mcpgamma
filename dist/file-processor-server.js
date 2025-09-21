// file-processor-client.js
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

async function main() {
  console.log('🚀 Starting File Processor MCP client...');
    
  try {
    // Create transport to file processor server
    const transport = new StdioClientTransport({
      command: 'node',
      args: ['dist/file-processor-server.js'],
      options: {
        env: { ...process.env },
        cwd: process.cwd()
      }
    });

    // Create client
    const client = new Client(
      { 
        name: "file-processor-client", 
        version: "1.0.0" 
      },
      { 
        capabilities: {
          tools: {}
        }
      }
    );

    console.log('🔌 Connecting to File Processor server...');
    await client.connect(transport);
    console.log('✅ Connected successfully!');

    // List available tools
    console.log('\n📋 Fetching available tools...');
    const toolsResult = await client.listTools();
    console.log(`Found ${toolsResult.tools.length} tools:`, 
      toolsResult.tools.map(t => t.name).join(', ')
    );

    // Test data for different tools
    const sampleVttContent = `WEBVTT

00:00:00.000 --> 00:00:05.000
John Doe: Welcome everyone to today's meeting.

00:00:05.500 --> 00:00:10.000
Jane Smith: Thank you John. Let's start with the agenda.

00:00:10.500 --> 00:00:15.000
John Doe: First item is the quarterly review.

00:00:15.500 --> 00:00:20.000
Jane Smith: The numbers look good this quarter.`;

    const sampleTranscriptText = `John Doe: Welcome to our quarterly meeting everyone.
Jane Smith: Thanks John. I have the latest figures here.
John Doe: Great, let's review them together.
[INAUDIBLE] 
Jane Smith: The revenue increased by 15% this quarter.
[CROSSTALK]
John Doe: That's excellent news for the team.`;

    // Test each tool with appropriate data
    for (const tool of toolsResult.tools) {
      console.log(`\n🔧 Testing tool: ${tool.name}`);
      console.log(`   Description: ${tool.description}`);

      let args = {};
      switch (tool.name) {
        case 'parse_vtt_transcript':
          args = { content: sampleVttContent };
          console.log('   Parsing sample VTT transcript...');
          break;
          
        case 'clean_transcript_text':
          args = { content: sampleTranscriptText };
          console.log('   Cleaning sample transcript text...');
          break;
          
        case 'extract_speakers':
          args = { content: sampleTranscriptText };
          console.log('   Extracting speakers from transcript...');
          break;
          
        case 'save_temp_file':
          args = { 
            content: 'This is a test file created by the MCP File Processor client.\n\nTimestamp: ' + new Date().toISOString(), 
            extension: 'txt' 
          };
          console.log('   Saving test content to temporary file...');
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
        
        console.log(`   ✅ Success!`);
        
        // Display relevant information from the response
        if (response.result) {
          if (typeof response.result === 'string') {
            // For cleaned text
            const preview = response.result.length > 100 
              ? response.result.substring(0, 100) + '...'
              : response.result;
            console.log(`   📝 Result: "${preview}"`);
            
          } else if (response.result.speakers) {
            // For speaker extraction
            console.log(`   🎤 Found ${response.result.speakers.length} speakers: ${response.result.speakers.join(', ')}`);
            
          } else if (response.result.entries) {
            // For VTT parsing
            console.log(`   📄 Parsed ${response.result.entries.length} transcript entries`);
            console.log(`   🎤 Speakers: ${response.result.speakers.join(', ')}`);
            
          } else if (response.result.filePath) {
            // For file saving
            console.log(`   💾 File saved: ${response.result.fileName}`);
            console.log(`   📁 Path: ${response.result.filePath}`);
            console.log(`   📏 Size: ${response.result.size} bytes`);
            
          } else {
            console.log(`   📊 Response type: ${typeof response.result}`);
          }
        }
        
      } catch (callError) {
        console.error(`   ❌ Error calling ${tool.name}:`, callError.message);
        
        // Provide specific guidance
        if (callError.message.includes('ENOENT')) {
          console.error('   💡 Hint: File or directory not found');
        } else if (callError.message.includes('permission')) {
          console.error('   💡 Hint: Permission denied - check file/directory permissions');
        } else if (callError.message.includes('parse')) {
          console.error('   💡 Hint: This might be the schema parsing error');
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
    
    // Specific troubleshooting
    if (error.message.includes('ENOENT')) {
      console.error('\n💡 Hint: Make sure you\'ve built the server with "npm run build"');
    } else if (error.message.includes('resultSchema.parse')) {
      console.error('\n💡 Hint: Update to the fixed package.json and rebuild');
    }
    
    process.exit(1);
  }
}

// Graceful shutdown handling
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down gracefully...');
  process.exit(0);
});

main().catch((error) => {
  console.error('💥 Unhandled error:', error);
  process.exit(1);
});
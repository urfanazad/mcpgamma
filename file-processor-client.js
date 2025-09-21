import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

async function main() {
  console.log('Starting File Processor MCP client...');
    
  try {
    const transport = new StdioClientTransport({
      command: 'node',
      args: ['dist/file-processor-server.js'],
      options: {
        env: { ...process.env },
        cwd: process.cwd()
      }
    });

    const client = new Client(
      { name: "file-processor-client", version: "1.0.0" },
      { capabilities: {} }
    );

    console.log('Connecting to File Processor server...');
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
        case 'parse_vtt_transcript':
          args = { content: 'WEBVTT\n\n00:00:00.000 --> 00:00:05.000\nSpeaker 1: Hello world' };
          break;
        case 'clean_transcript_text':
          args = { content: 'Raw transcript content here' };
          break;
        case 'extract_speakers':
          args = { content: 'Transcript content here' };
          break;
        case 'save_temp_file':
          args = { content: 'Temporary file content', extension: 'txt' };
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
}

main().catch(console.error);

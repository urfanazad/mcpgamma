// src/file-processor-server.ts
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequest } from '@modelcontextprotocol/sdk/types.js';
import * as fs from 'fs/promises';
import * as path from 'path';

class FileProcessorMCPServer {
  private server: Server;

  constructor() {
    this.server = new Server(
      {
        name: 'file-processor-server',
        version: '1.0.0'
      },
      {
        capabilities: {
          tools: {},
          resources: {}
        }
      }
    );

    this.setupTools();
  }

  private setupTools() {
    this.server.setRequestHandler('tools/call', async (request: CallToolRequest) => {
      const { name, arguments: args } = request.params;

      switch (name) {
        case 'parse_vtt_transcript':
          return await this.parseVttTranscript(args?.content || args?.filePath);
        
        case 'clean_transcript_text':
          return await this.cleanTranscriptText(args?.content);
        
        case 'extract_speakers':
          return await this.extractSpeakers(args?.content);
        
        case 'save_temp_file':
          return await this.saveTempFile(args?.content, args?.extension);
        
        default:
          throw new Error(`Unknown tool: ${name}`);
      }
    });

    this.server.setRequestHandler('tools/list', async () => {
      return {
        tools: [
          {
            name: 'parse_vtt_transcript',
            description: 'Parse VTT transcript file and extract text',
            inputSchema: {
              type: 'object',
              properties: {
                content: {
                  type: 'string',
                  description: 'VTT file content'
                },
                filePath: {
                  type: 'string',
                  description: 'Path to VTT file'
                }
              }
            }
          },
          {
            name: 'clean_transcript_text',
            description: 'Clean and format transcript text',
            inputSchema: {
              type: 'object',
              properties: {
                content: {
                  type: 'string',
                  description: 'Raw transcript content'
                }
              },
              required: ['content']
            }
          },
          {
            name: 'extract_speakers',
            description: 'Extract speaker information from transcript',
            inputSchema: {
              type: 'object',
              properties: {
                content: {
                  type: 'string',
                  description: 'Transcript content'
                }
              },
              required: ['content']
            }
          },
          {
            name: 'save_temp_file',
            description: 'Save content to temporary file',
            inputSchema: {
              type: 'object',
              properties: {
                content: {
                  type: 'string',
                  description: 'File content'
                },
                extension: {
                  type: 'string',
                  description: 'File extension',
                  default: 'txt'
                }
              },
              required: ['content']
            }
          }
        ]
      };
    });
  }

  private async parseVttTranscript(contentOrPath: string) {
    try {
      let content: string;
      
      if (contentOrPath.includes('WEBVTT') || contentOrPath.includes('-->')) {
        // It's content
        content = contentOrPath;
      } else {
        // It's a file path
        content = await fs.readFile(contentOrPath, 'utf-8');
      }

      // Parse VTT format
      const lines = content.split('\n');
      const transcript: Array<{timestamp: string, text: string, speaker?: string}> = [];
      
      let currentEntry: any = {};
      
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        
        if (line.includes('-->')) {
          currentEntry.timestamp = line;
        } else if (line && !line.startsWith('WEBVTT') && !line.match(/^\d+$/)) {
          // Extract speaker if present
          const speakerMatch = line.match(/^([^:]+):\s*(.+)/);
          if (speakerMatch) {
            currentEntry.speaker = speakerMatch[1].trim();
            currentEntry.text = speakerMatch[2].trim();
          } else {
            currentEntry.text = line;
          }
          
          if (currentEntry.timestamp) {
            transcript.push({...currentEntry});
            currentEntry = {};
          }
        }
      }

      const fullText = transcript.map(entry => 
        entry.speaker ? `${entry.speaker}: ${entry.text}` : entry.text
      ).join('\n\n');

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              fullText,
              entries: transcript,
              speakers: [...new Set(transcript.map(e => e.speaker).filter(Boolean))]
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      throw new Error(`Failed to parse VTT transcript: ${error}`);
    }
  }

  private async cleanTranscriptText(content: string) {
    try {
      // Clean up common transcript artifacts
      let cleaned = content
        .replace(/\[INAUDIBLE\]/g, '')
        .replace(/\[CROSSTALK\]/g, '')
        .replace(/\[MUSIC\]/g, '')
        .replace(/\s+/g, ' ')
        .replace(/\n\s*\n/g, '\n\n')
        .trim();

      return {
        content: [
          {
            type: 'text',
            text: cleaned
          }
        ]
      };
    } catch (error) {
      throw new Error(`Failed to clean transcript: ${error}`);
    }
  }

  private async extractSpeakers(content: string) {
    try {
      const speakerPattern = /^([^:\n]+):\s*/gm;
      const speakers = new Set<string>();
      let match;

      while ((match = speakerPattern.exec(content)) !== null) {
        speakers.add(match[1].trim());
      }

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              speakers: Array.from(speakers),
              count: speakers.size
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      throw new Error(`Failed to extract speakers: ${error}`);
    }
  }

  private async saveTempFile(content: string, extension: string = 'txt') {
    try {
      const tempDir = '/tmp';
      const fileName = `transcript_${Date.now()}.${extension}`;
      const filePath = path.join(tempDir, fileName);
      
      await fs.writeFile(filePath, content);

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              filePath,
              fileName,
              size: content.length
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      throw new Error(`Failed to save temp file: ${error}`);
    }
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('File Processor MCP Server running on stdio');
  }
}

const fileProcessorServer = new FileProcessorMCPServer();
fileProcessorServer.run().catch(console.error);
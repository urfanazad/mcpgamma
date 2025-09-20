// src/onedrive-server.ts
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequest } from '@modelcontextprotocol/sdk/types.js';
import { Client } from '@microsoft/microsoft-graph-client';
import { AuthenticationProvider } from '@microsoft/microsoft-graph-client';
import { ConfidentialClientApplication } from '@azure/msal-node';
import * as dotenv from 'dotenv';
dotenv.config();

interface OneDriveConfig {
  clientId: string;
  clientSecret: string;
  tenantId: string;
}

class OneDriveMCPServer {
  private server: Server;
  private graphClient: Client | null = null;
  private config: OneDriveConfig;

  constructor(config: OneDriveConfig) {
    this.config = config;
    this.server = new Server(
      {
        name: 'onedrive-server',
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

  private async getGraphClient(): Promise<Client> {
    if (this.graphClient) return this.graphClient;

    const clientApp = new ConfidentialClientApplication({
      auth: {
        clientId: this.config.clientId,
        clientSecret: this.config.clientSecret,
        authority: `https://login.microsoftonline.com/${this.config.tenantId}`
      }
    });

    const clientCredentialRequest = {
      scopes: ['https://graph.microsoft.com/.default']
    };

    const response = await clientApp.acquireTokenByClientCredential(clientCredentialRequest);
    
    this.graphClient = Client.initWithMiddleware({
      authProvider: {
        getAccessToken: async () => response?.accessToken || ''
      }
    });

    return this.graphClient;
  }

  private setupTools() {
    // Search for transcript files
    this.server.setRequestHandler('tools/call', async (request: CallToolRequest) => {
      const { name, arguments: args } = request.params;

      switch (name) {
        case 'search_transcripts':
          return await this.searchTranscripts(args?.query || 'transcript');
        
        case 'download_file':
          return await this.downloadFile(args?.fileId);
        
        case 'list_recent_files':
          return await this.listRecentFiles(args?.days || 7);
        
        default:
          throw new Error(`Unknown tool: ${name}`);
      }
    });

    // List available tools
    this.server.setRequestHandler('tools/list', async () => {
      return {
        tools: [
          {
            name: 'search_transcripts',
            description: 'Search for Teams transcript files in OneDrive',
            inputSchema: {
              type: 'object',
              properties: {
                query: {
                  type: 'string',
                  description: 'Search query for transcript files',
                  default: 'transcript'
                }
              }
            }
          },
          {
            name: 'download_file',
            description: 'Download a file from OneDrive by ID',
            inputSchema: {
              type: 'object',
              properties: {
                fileId: {
                  type: 'string',
                  description: 'The OneDrive file ID to download'
                }
              },
              required: ['fileId']
            }
          },
          {
            name: 'list_recent_files',
            description: 'List recent files from OneDrive',
            inputSchema: {
              type: 'object',
              properties: {
                days: {
                  type: 'number',
                  description: 'Number of days to look back',
                  default: 7
                }
              }
            }
          }
        ]
      };
    });
  }

  private async searchTranscripts(query: string) {
    try {
      const client = await this.getGraphClient();
      
      // Search for transcript files
      const searchResults = await client
        .api(`/me/drive/root/search(q='${query}')`)
        .filter("file ne null")
        .get();

      const transcriptFiles = searchResults.value.filter((file: any) => 
        file.name.toLowerCase().includes('transcript') || 
        file.name.endsWith('.vtt') ||
        file.name.endsWith('.txt')
      );

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              found: transcriptFiles.length,
              files: transcriptFiles.map((file: any) => ({
                id: file.id,
                name: file.name,
                size: file.size,
                lastModified: file.lastModifiedDateTime,
                webUrl: file.webUrl
              }))
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      throw new Error(`Failed to search transcripts: ${error}`);
    }
  }

  private async downloadFile(fileId: string) {
    try {
      const client = await this.getGraphClient();
      
      const fileContent = await client
        .api(`/me/drive/items/${fileId}/content`)
        .get();

      return {
        content: [
          {
            type: 'text',
            text: fileContent.toString()
          }
        ]
      };
    } catch (error) {
      throw new Error(`Failed to download file: ${error}`);
    }
  }

  private async listRecentFiles(days: number) {
    try {
      const client = await this.getGraphClient();
      const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
      
      const recentFiles = await client
        .api('/me/drive/root/children')
        .filter(`lastModifiedDateTime ge ${cutoffDate}`)
        .orderby('lastModifiedDateTime desc')
        .get();

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              files: recentFiles.value.map((file: any) => ({
                id: file.id,
                name: file.name,
                lastModified: file.lastModifiedDateTime,
                type: file.file ? 'file' : 'folder'
              }))
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      throw new Error(`Failed to list recent files: ${error}`);
    }
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('OneDrive MCP Server running on stdio');
  }
}

// Start server
const oneDriveConfig: OneDriveConfig = {
  clientId: process.env.AZURE_CLIENT_ID!,
  clientSecret: process.env.AZURE_CLIENT_SECRET!,
  tenantId: process.env.AZURE_TENANT_ID!
};

const server = new OneDriveMCPServer(oneDriveConfig);
server.run().catch(console.error);
// src/onedrive-server.ts
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { Client } from '@microsoft/microsoft-graph-client';
import { ConfidentialClientApplication } from '@azure/msal-node';
import { z } from 'zod';
import * as dotenv from 'dotenv';

dotenv.config();

// Input schemas
const SearchTranscriptsSchema = z.object({
  query: z.string().default('transcript')
});

const DownloadFileSchema = z.object({
  fileId: z.string()
});

const ListRecentFilesSchema = z.object({
  days: z.number().default(7)
});

class OneDriveMCPServer {
  private server: Server;
  private graphClient: Client | null = null;
  private config: {
    clientId: string;
    clientSecret: string;
    tenantId: string;
  };

  constructor(config: any) {
    this.config = config;
    
    this.server = new Server(
      {
        name: 'onedrive-server',
        version: '1.0.0'
      },
      {
        capabilities: {
          tools: {}
        }
      }
    );

    this.setupTools();
  }

  private async getGraphClient(): Promise<Client> {
    if (this.graphClient) return this.graphClient;

    try {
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
      
      if (!response?.accessToken) {
        throw new Error('Failed to acquire access token');
      }

      this.graphClient = Client.initWithMiddleware({
        authProvider: {
          getAccessToken: async () => response.accessToken
        }
      });

      return this.graphClient;
    } catch (error) {
      throw new Error(
        `Failed to initialize Graph client: ${error}`
      );
    }
  }

  private setupTools(): void {
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      try {
        const { name, arguments: args } = request.params;

        switch (name) {
          case 'search_transcripts': {
            const parsed = SearchTranscriptsSchema.parse(args || {});
            return await this.searchTranscripts(parsed.query);
          }
          case 'download_file': {
            const parsed = DownloadFileSchema.parse(args || {});
            return await this.downloadFile(parsed.fileId);
          }
          case 'list_recent_files': {
            const parsed = ListRecentFilesSchema.parse(args || {});
            return await this.listRecentFiles(parsed.days);
          }
          default:
            throw new Error(
              `Unknown tool: ${name}`
            );
        }
      } catch (error) {
        if (error instanceof z.ZodError) {
          throw new Error(
            `Invalid parameters: ${error.message}`
          );
        }
        throw error;
      }
    });

    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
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
      
      const searchResults = await client
        .api(`/me/drive/root/search(q='${encodeURIComponent(query)}')`)
        .filter("file ne null")
        .get();

      const transcriptFiles = searchResults.value.filter((file: any) =>
        file.name.toLowerCase().includes('transcript') ||
        file.name.endsWith('.vtt') ||
        file.name.endsWith('.txt')
      );

      return {
        found: transcriptFiles.length,
        files: transcriptFiles.map((file: any) => ({
          id: file.id,
          name: file.name,
          size: file.size,
          lastModified: file.lastModifiedDateTime,
          webUrl: file.webUrl
        }))
      };
    } catch (error) {
      throw new Error(
        `Failed to search transcripts: ${error}`
      );
    }
  }

  private async downloadFile(fileId: string) {
    try {
      const client = await this.getGraphClient();
      
      const fileContent = await client
        .api(`/me/drive/items/${fileId}/content`)
        .get();

      return {
        content: fileContent.toString(),
        fileId: fileId
      };
    } catch (error) {
      throw new Error(
        `Failed to download file: ${error}`
      );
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
        files: recentFiles.value.map((file: any) => ({
          id: file.id,
          name: file.name,
          lastModified: file.lastModifiedDateTime,
          type: file.file ? 'file' : 'folder'
        }))
      };
    } catch (error) {
      throw new Error(
        `Failed to list recent files: ${error}`
      );
    }
  }

  async run(): Promise<void> {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('OneDrive MCP Server running on stdio');
  }
}

// Validate environment variables
const requiredEnvVars = ['AZURE_CLIENT_ID', 'AZURE_CLIENT_SECRET', 'AZURE_TENANT_ID'];
const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);

if (missingVars.length > 0) {
  console.error(`Missing required environment variables: ${missingVars.join(', ')}`);
  process.exit(1);
}

// Start server
const server = new OneDriveMCPServer({
  clientId: process.env.AZURE_CLIENT_ID!,
  clientSecret: process.env.AZURE_CLIENT_SECRET!,
  tenantId: process.env.AZURE_TENANT_ID!
});

server.run().catch(console.error);
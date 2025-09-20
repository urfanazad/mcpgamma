// src/gamma-server.ts
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import axios from 'axios';
import * as dotenv from 'dotenv';
dotenv.config();

// Then use process.env.VARIABLE_NAME
const config = {
  clientId: process.env.AZURE_CLIENT_ID!,
  clientSecret: process.env.AZURE_CLIENT_SECRET!,
  tenantId: process.env.AZURE_TENANT_ID!
};

interface GammaConfig {
  apiKey: string;
  baseUrl: string;
}

class GammaMCPServer {
  private server: Server;
  private config: GammaConfig;

  constructor(config: GammaConfig) {
    this.config = config;
    this.server = new Server(
      {
        name: 'gamma-server',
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

  private setupTools() {
    this.server.setRequestHandler('tools/call', async (request) => {
      const { name, arguments: args } = request.params;

      switch (name) {
        case 'create_presentation':
          return await this.createPresentation(args);
        
        case 'get_presentation':
          return await this.getPresentation(args?.id);
        
        case 'list_templates':
          return await this.listTemplates();
        
        default:
          throw new Error(`Unknown tool: ${name}`);
      }
    });

    this.server.setRequestHandler('tools/list', async () => {
      return {
        tools: [
          {
            name: 'create_presentation',
            description: 'Create a new Gamma presentation',
            inputSchema: {
              type: 'object',
              properties: {
                title: {
                  type: 'string',
                  description: 'Presentation title'
                },
                slides: {
                  type: 'array',
                  description: 'Array of slide objects',
                  items: {
                    type: 'object',
                    properties: {
                      title: { type: 'string' },
                      content: { type: 'string' }
                    }
                  }
                },
                template: {
                  type: 'string',
                  description: 'Template to use',
                  default: 'professional'
                }
              },
              required: ['title', 'slides']
            }
          },
          {
            name: 'get_presentation',
            description: 'Get a presentation by ID',
            inputSchema: {
              type: 'object',
              properties: {
                id: {
                  type: 'string',
                  description: 'Presentation ID'
                }
              },
              required: ['id']
            }
          },
          {
            name: 'list_templates',
            description: 'List available presentation templates'
          }
        ]
      };
    });
  }

  private async createPresentation(args: any) {
    try {
      const response = await axios.post(
        `${this.config.baseUrl}/presentations`,
        {
          title: args.title,
          slides: args.slides,
          template: args.template || 'professional'
        },
        {
          headers: {
            'Authorization': `Bearer ${this.config.apiKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: true,
              presentation: response.data
            }, null, 2)
          }
        ]
      };
    } catch (error: any) {
      throw new Error(`Failed to create presentation: ${error.response?.data || error.message}`);
    }
  }

  private async getPresentation(id: string) {
    try {
      const response = await axios.get(
        `${this.config.baseUrl}/presentations/${id}`,
        {
          headers: {
            'Authorization': `Bearer ${this.config.apiKey}`
          }
        }
      );

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(response.data, null, 2)
          }
        ]
      };
    } catch (error: any) {
      throw new Error(`Failed to get presentation: ${error.response?.data || error.message}`);
    }
  }

  private async listTemplates() {
    try {
      const response = await axios.get(
        `${this.config.baseUrl}/templates`,
        {
          headers: {
            'Authorization': `Bearer ${this.config.apiKey}`
          }
        }
      );

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(response.data, null, 2)
          }
        ]
      };
    } catch (error: any) {
      throw new Error(`Failed to list templates: ${error.response?.data || error.message}`);
    }
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('Gamma MCP Server running on stdio');
  }
}

// Start server
const config = {
  apiKey: process.env.GAMMA_API_KEY!,
  baseUrl: process.env.GAMMA_BASE_URL || 'https://api.gamma.app/v1'
};

const server = new GammaMCPServer(config);
server.run().catch(console.error);
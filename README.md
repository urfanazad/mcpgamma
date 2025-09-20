# Teams Analyzer MCP Servers

This project contains three Model Context Protocol (MCP) servers for analyzing Microsoft Teams transcripts:

## MCP Servers

1. **OneDrive MCP Server** - Searches and downloads transcript files from OneDrive
2. **Gamma MCP Server** - Creates presentations using the Gamma API
3. **File Processor MCP Server** - Processes and cleans transcript files

## Setup Instructions

### Prerequisites

1. **Install Node.js and npm**:
   - Download from [nodejs.org](https://nodejs.org/)
   - Ensure both `node` and `npm` commands work in your terminal

### Installation

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Set up environment variables**:
   - Copy `.env.example` to `.env`
   - Fill in your actual credentials:
     ```
     AZURE_CLIENT_ID=your_azure_client_id_here
     AZURE_CLIENT_SECRET=your_azure_client_secret_here
     AZURE_TENANT_ID=your_azure_tenant_id_here
     GAMMA_API_KEY=your_gamma_api_key_here
     GAMMA_BASE_URL=https://api.gamma.app/v1
     ```

3. **Build the project**:
   ```bash
   npm run build
   ```

### Running the Servers

Start individual servers:
```bash
# OneDrive server
npm run start:onedrive

# Gamma server  
npm run start:gamma

# File processor server
npm run start:processor
```

## What Was Fixed

### Major Issues Resolved:

1. **Missing Dependencies**: Added `dotenv` package to handle environment variables
2. **File Structure**: Moved all TypeScript files to `src/` directory to match `tsconfig.json`
3. **Configuration Conflicts**: Fixed duplicate `config` variables and type mismatches
4. **TypeScript Types**: Added proper type annotations for request handlers
5. **Import Issues**: Organized imports and added missing type imports

### Files Structure:
```
/
├── src/
│   ├── gamma-server.ts          # Fixed Gamma API integration
│   ├── onedrive-server.ts       # Fixed OneDrive/Graph API integration  
│   └── file-processor-server.ts # Fixed file processing utilities
├── package.json                 # Updated with dotenv dependency
├── tsconfig.json               # Points to src/ directory
├── .env.example                # Template for environment variables
└── README.md                   # This file
```

### Next Steps:

1. **Install Node.js and npm** if not already installed
2. **Run `npm install`** to install all dependencies
3. **Create `.env` file** with your actual API credentials
4. **Run `npm run build`** to compile TypeScript
5. **Test individual servers** with the start scripts

The main errors were related to missing dependencies and incorrect file structure. Once Node.js is installed and `npm install` is run, the TypeScript compilation errors should be resolved.
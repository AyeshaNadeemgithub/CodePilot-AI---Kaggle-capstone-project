const express = require('express');
const cors = require('cors');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
const fs = require('fs');

const { handleMcpRequest, callTool, SECURE_WORKSPACE } = require('./mcp-server');
const ADKOrchestrator = require('./orchestrator');

const app = express();
const PORT = process.env.PORT || 3000;

// Enable CORS and JSON body parser
app.use(cors());
app.use(express.json());

// In-memory store for past workflows for history lookup
const workflowHistory = [];

/**
 * Endpoint: Standard MCP JSON-RPC Interface
 * Accessible at POST /api/mcp
 */
app.post('/api/mcp', async (req, res) => {
  try {
    const response = await handleMcpRequest(req.body);
    res.json(response);
  } catch (err) {
    res.status(500).json({
      jsonrpc: '2.0',
      error: { code: -32603, message: err.message },
      id: req.body.id || null
    });
  }
});

/**
 * Endpoint: List secure workspace files
 */
app.get('/api/files', async (req, res) => {
  const result = await callTool('list_workspace_files', {});
  if (result.isError) {
    return res.status(500).json({ error: result.content[0].text });
  }
  res.json(JSON.parse(result.content[0].text));
});

/**
 * Endpoint: Get workspace file content
 */
app.get('/api/files/:filename', async (req, res) => {
  const filename = req.params.filename;
  const result = await callTool('read_workspace_file', { filePath: filename });
  if (result.isError) {
    return res.status(404).json({ error: result.content[0].text });
  }
  res.json({ content: result.content[0].text });
});

/**
 * Endpoint: Write/Update file content directly
 */
app.post('/api/files/:filename', async (req, res) => {
  const filename = req.params.filename;
  const { content } = req.body;
  const result = await callTool('write_workspace_file', { filePath: filename, content });
  if (result.isError) {
    return res.status(400).json({ error: result.content[0].text });
  }
  res.json({ message: result.content[0].text });
});

/**
 * Endpoint: Execute code in the sandbox directly
 */
app.post('/api/sandbox/execute', async (req, res) => {
  const { code } = req.body;
  const result = await callTool('sandbox_execute', { code });
  res.json({
    success: !result.isError,
    output: result.content[0].text
  });
});

/**
 * Endpoint: Get recent workflow execution history
 */
app.get('/api/history', (req, res) => {
  res.json(workflowHistory);
});

// Serve frontend build output files if they exist
const frontendDistPath = path.join(__dirname, 'frontend', 'dist');
if (fs.existsSync(frontendDistPath)) {
  app.use(express.static(frontendDistPath));
  
  // Single Page App fallback routing
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(frontendDistPath, 'index.html'));
  });
} else {
  // fallback for development if frontend isn't compiled yet
  app.get('/', (req, res) => {
    res.send(`
      <body style="font-family: sans-serif; padding: 40px; text-align: center; background: #0c0f1d; color: #a5b4fc;">
        <h1>CodePilot AI Server Online</h1>
        <p>Backend API and MCP endpoints are listening on port ${PORT}.</p>
        <p>To view the dashboard, build the frontend client using <code>npm run build:frontend</code> or run the client dev server.</p>
      </body>
    `);
  });
}

// Create HTTP server
const server = http.createServer(app);

// Initialize WebSocket server for streaming agent execution logs
const wss = new WebSocket.Server({ server, path: '/ws' });

wss.on('connection', (ws) => {
  console.log('WS Dashboard Client Connected.');

  ws.on('message', async (message) => {
    try {
      const data = JSON.parse(message);
      
      if (data.type === 'run-workflow') {
        const { prompt, config } = data;
        const orchestrator = new ADKOrchestrator();
        
        // Log callbacks send incremental updates to client
        const result = await orchestrator.runWorkflow(prompt, config, (step) => {
          ws.send(JSON.stringify({ type: 'step', step }));
        });

        // Store history (only keep last 10 items)
        workflowHistory.unshift({
          prompt,
          timestamp: new Date().toISOString(),
          ...result
        });
        if (workflowHistory.length > 10) workflowHistory.pop();

        ws.send(JSON.stringify({ type: 'completed', result }));
      }
    } catch (err) {
      ws.send(JSON.stringify({ type: 'error', message: err.message }));
    }
  });

  ws.on('close', () => {
    console.log('WS Dashboard Client Disconnected.');
  });
});

// Start Express Server
server.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🚀 CodePilot AI Server listening on http://localhost:${PORT}`);
  console.log(`🔗 MCP Endpoint mounted at http://localhost:${PORT}/api/mcp`);
  console.log(`📁 Secure Workspace: ${SECURE_WORKSPACE}`);
  console.log(`====================================================`);
});

<div align="center">

# 🚀 CodePilot AI

### AI-Powered Multi-Agent Code Development Platform

Build • Review • Fix • Document — powered by an ADK Multi-Agent System with a secure MCP Server.

![Node.js](https://img.shields.io/badge/Node.js-18+-339933?style=for-the-badge&logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-Frontend-646CFF?style=for-the-badge&logo=vite)
![Express](https://img.shields.io/badge/Express.js-Backend-000000?style=for-the-badge&logo=express)
![MCP](https://img.shields.io/badge/MCP-Server-blue?style=for-the-badge)
![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)

</div>

---

# ✨ Overview

**CodePilot AI** is a full-stack AI-powered development platform that automates the software development lifecycle using a collaborative **ADK Multi-Agent System**.

The platform combines specialized AI agents with a secure **Model Context Protocol (MCP) Server** to generate code, review quality, fix issues, and create documentation—all within a safe execution environment.

Designed with a modern React dashboard and modular architecture, CodePilot AI can be deployed locally on **localhost:3000**.

---

<img width="957" height="410" alt="Image" src="https://github.com/user-attachments/assets/242fd266-f033-4f04-b970-e381167d79e6" />


# 🎯 Features

## 🤖 ADK Multi-Agent System

Four specialized agents work together to complete development tasks.

| Agent | Responsibility |
|--------|----------------|
| 💻 Code Assistant | Generates production-ready code |
| 🔍 Code Review | Reviews code quality, syntax, and security |
| 🛠 Bug Fix | Detects and repairs issues automatically |
| 📄 Documentation | Generates comments and project documentation |

---

## 🔒 MCP Server

Secure JSON-RPC based server providing tools for:

- 📁 Safe File Read/Write
- 📝 Syntax Validation
- ⚡ Secure Code Execution
- 🧰 Tool Routing
- 🔄 Agent Communication

---

## 🛡 Security

- Input Validation
- Safe File Operations
- VM Sandboxed Execution
- Restricted Module Access
- Execution Timeout Protection
- Error Handling

---

## 🎨 Modern Dashboard

- Clean responsive interface
- Real-time agent workflow
- Live execution logs
- File explorer
- Code output viewer
- Glassmorphism UI

---

# 🏗 Project Structure

```text
codepilot-ai/
│
├── agents/
│   ├── code-assistant.js
│   ├── code-reviewer.js
│   ├── bug-fixer.js
│   └── documentation-agent.js
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── vite.config.js
│   └── index.html
│
├── secure-workspace/
│
├── orchestrator.js
├── mcp-server.js
├── server.js
├── package.json
└── README.md
```

---

# 🚀 Getting Started

## Prerequisites

- Node.js v18+
- npm

---

## Installation

Install dependencies.

```bash
npm run install:all
```

---

## Build Frontend

```bash
npm run build:frontend
```

---

## Start Application

```bash
npm start
```

Open:

```
http://localhost:3000
```

---

# 🔄 Agent Workflow

```text
User Request
      │
      ▼
Code Assistant Agent
      │
      ▼
Code Review Agent
      │
      ▼
Bug Fix Agent
      │
      ▼
Code Review Agent
      │
      ▼
Documentation Agent
      │
      ▼
Secure Workspace
```

---

# 🧠 Technology Stack

| Category | Technology |
|-----------|------------|
| Frontend | React + Vite |
| Backend | Node.js + Express |
| Communication | WebSockets |
| AI Architecture | ADK Multi-Agent |
| Tool Layer | MCP Server |
| Security | Node VM Sandbox |
| Runtime | localhost:3000 |

---

# 📂 End-to-End Demo

### 1️⃣ Launch the Dashboard

Start the server and open:

```
http://localhost:3000
```

---

### 2️⃣ Create a Task

Example prompt:

> Create a calculator module.

---

### 3️⃣ Multi-Agent Execution

The agents collaborate automatically.

```
User
   │
   ▼
Code Assistant
   │
   ▼
Reviewer
   │
   ▼
Bug Fixer
   │
   ▼
Reviewer
   │
   ▼
Documentation
```

---

### 4️⃣ Secure Execution

Generated files are stored inside the secure workspace and executed inside a sandboxed Node.js VM with restricted permissions.

---

# 🔐 Security Highlights

✅ Input Validation

✅ Safe File Operations

✅ JSON-RPC MCP Communication

✅ Secure VM Sandbox

✅ Timeout Protection

✅ Restricted System Access

✅ Proper Error Handling

---

# 📌 Core Concepts

- ADK Multi-Agent System
- MCP Server Architecture
- Secure Sandboxed Execution
- Agent Skills & Tool Routing
- Real-Time Dashboard
- Modular Project Structure

---

# 📜 License

This project is provided for educational and demonstration purposes.

---

<div align="center">

### ⭐ CodePilot AI

**Generate • Review • Fix • Document**

Built with ❤️ using **React**, **Node.js**, **ADK Multi-Agent**, and **MCP Server**.

</div>

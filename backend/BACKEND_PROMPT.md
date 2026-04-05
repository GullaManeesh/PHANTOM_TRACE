# PhantomTrace Backend Build Prompt

This backend was scaffolded from your provided build prompt.

## Build Order Completed
1. src/models/Client.js
2. src/models/Log.js
3. src/models/Alert.js
4. src/models/AgentFinding.js
5. src/middleware/verifyToken.js
6. src/middleware/validateApiKey.js
7. src/routes/auth.js
8. src/routes/ingest.js
9. src/routes/alerts.js
10. src/routes/logs.js
11. src/routes/stats.js
12. src/routes/agents.js
13. src/routes/threatmap.js
14. src/routes/chat.js
15. src/queues/logQueue.js
16. src/socket/socketHandler.js
17. src/server.js

## Notes
- Unknown/missing API key ingestion is accepted and tagged as unknown_source.
- Socket.io events are emitted per-client room for tenant isolation.
- Queue worker is wired via Bull + Redis and calls Python agent pipeline.

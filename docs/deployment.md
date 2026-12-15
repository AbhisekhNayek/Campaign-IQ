# Deployment and operation

Use a Node.js host with Next.js App Router streaming support. Use Node 22 and preserve package-lock.json. The production commands are:

```sh
npm ci
npm run build
npm start
```

Set PORT as needed or pass `npm start -- --port 8080`. For a managed Next.js platform, import the repository using the Next.js preset and build command `npm run build`. Store GEMINI_API_KEY in the server's environment secret store. Configure GEMINI_MODEL if needed. Check /api/health and run a structured synthetic decision after deployment. A static file host cannot execute these API routes. [Next.js deployment documentation](https://nextjs.org/docs/app/getting-started/deploying)

## Before public multi-user access

This release is a single-user local application. Restrict any shared deployment to trusted operators until the following controls are in place.

- Authenticate users and enforce tenant-level authorization on every request, evidence record, plan, export and field containing sensitive information.
- Replace device-specific browser history with encrypted durable storage, tenant isolation, migrations, backups, retention/deletion controls and access auditing.
- Apply per-user and per-tenant request limits, concurrent execution limits, Gemini token quotas and spend controls. Add authenticated session and CSRF protection appropriate to the deployment.
- Use TLS, request limits at ingress and application layers, provider egress restrictions and protected server secrets with rotation. Configure the reverse proxy to preserve NDJSON streaming.
- Review logging, observability and model-provider data handling for customer obligations. Use minimal redacted events and avoid raw evidence, prompts, images and credentials.
- Scan the locked dependencies and service configuration before release. Test authorization boundaries and recovery procedures against the deployment environment.

The current endpoints validate bounded inputs and use safe errors. They do not include an identity provider or distributed rate limiter. [OWASP REST Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html)


# CNCTA Toolkit

Advanced base layout optimizer for Command & Conquer: Tiberium Alliances. Features power plant optimization algorithms, base scanner, layout calculator, and CNCOpt integration.

## Features

- 🔋 **Power Plant Optimizer** - Advanced algorithms for optimal power plant and accumulator placement
- 🔍 **Base Scanner** - Analyze player and NPC bases
- 🔗 **CNCOpt Integration** - Seamless integration with community tools
- 🌐 **Web Extension** - Browser addon for in-game functionality
- 💻 **CLI Interface** - Command-line tools for layout optimization

## Requirements

- [Bun](https://bun.sh/) runtime (recommended) or Node.js 20+
- Firefox (for browser extension development)

## Installation

```bash
# Clone the repository
git clone https://github.com/joscarras/cncta-toolkit.git
cd cncta-toolkit

# Install dependencies
bun install
```

## Configuration

### Server Token

The token is a password shared by the server and the add-on. No service issues it: it's a random string you make up. Both sides read it from `src/defaults.ts`, not from `.env`, and it must be the same on both. The repo only has the placeholder `__TOKEN__`.

To set the token, or replace one that is lost or leaked:

1. Stop Git from picking up your local `src/defaults.ts`, so the real token is never committed:
   ```bash
   git update-index --skip-worktree src/defaults.ts
   ```
2. Write a new random token into the file. This doesn't print it:
   ```bash
   sed -i "s/^export const token = .*/export const token = \"$(openssl rand -hex 32)\";/" src/defaults.ts
   ```
3. Copy that `token` line into `src/defaults.ts` on the server and restart it. With Docker, rebuild the image, because the file is copied into it.
4. Run `bun run addon:bundle` and load the new `web-ext-artifacts/cncta-toolkit.zip` in every browser that uses the add-on. Older zips stop working with the server.

If only your local copy is lost, copy the `token` line back from the server's `src/defaults.ts`. You don't need a new token.

Never commit or share the token, or a zip built with it. Agents: don't print it.

### Browser Extension Signing (Optional)

For Firefox addon signing, add to `.env`:

```env
WEB_EXT_API_KEY=your-amo-api-key
WEB_EXT_API_SECRET=your-amo-api-secret
```

## Usage

### CLI Tools

```bash
# Run layout optimizer once
bun run once

# Run in development mode with auto-reload
bun run dev

# Using Node.js instead of Bun
bun run node:dev
```

### Server Deployment

#### Development Server

```bash
# Start development server with auto-reload
bun run serve:dev

# Or production mode
bun run serve
```

The server starts on http://localhost:3000. The add-on sends its data to `host` in `src/defaults.ts`.

#### Production Deployment

1. **Set the token and host** in `src/defaults.ts` (see [Server Token](#server-token)).

2. **Start the server:**
   ```bash
   bun run serve
   ```

3. **Using Docker (optional):**
   ```bash
   docker-compose up -d
   ```

4. **Using a process manager (PM2):**
   ```bash
   npm install -g pm2
   pm2 start "bun run serve" --name cncta-toolkit
   pm2 save
   pm2 startup
   ```

### Browser Extension

```bash
# Build the extension into dist/ and pack web-ext-artifacts/cncta-toolkit.zip
bun run addon:bundle

# Run in Firefox for testing
bun run addon:run

# Run with persistent profile
bun run addon:start

# Build and sign for release
bun run addon:release

# Lint the addon
bun run addon:lint
```

### Google Sheet

The add-on's 📊 Sheet button writes every base of the logged-in account to a Google Sheet, one row each: levels, power, and how far each base is from the perfect layouts in `src/addon/perfect.ts`. Every account replaces only its own rows, so several accounts can share one sheet.

1. In the sheet, open Extensions → Apps Script and paste in `sheet/Code.gs`.
2. Deploy → New deployment → Web app, execute as yourself, access: Anyone.
3. Click 📊 Sheet in the game and paste the web app URL when asked. Shift-click the button to change it.

## Project Structure

```
cncta-toolkit/
├── src/
│   ├── addon/       # Browser extension code
│   ├── cli/         # Command-line interface
│   ├── power/       # Power plant optimization algorithms
│   ├── layout/      # Layout calculation utilities
│   ├── scan/        # Base scanner functionality
│   ├── server/      # Web server and API
│   └── defaults.ts  # Configuration constants
├── package.json
├── tsconfig.json
└── docker-compose.yml
```

## API Endpoints

When running the server:

- `POST /upload` - Upload base data (requires Bearer token authentication)
- `POST /sync` - Synchronize base layouts (requires Bearer token authentication)
- `GET /optimize` - Get optimized layout suggestions
- `GET /` - Web interface

All authenticated endpoints require the `Authorization: Bearer <TOKEN>` header.

## Development

```bash
# Type checking
bun run tsc

# Development mode with auto-reload
bun run dev

# Extension development
bun run addon:dev
```

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## Credits

This project was developed by Joseph Carras with assistance from various Claude AI models (Anthropic) for code optimization, architecture design, and documentation.

## License

ISC License - See package.json for details.

## Community

For Command & Conquer: Tiberium Alliances resources and tools:
- [CNCTAOpt](https://www.cnctaopt.com/) - Community optimization tools
- [CnCTA-SoO-SCRIPT-PACK](https://github.com/netquik/CnCTA-SoO-SCRIPT-PACK) - Community userscripts, useful as a reference for the game's API. To work with them here, clone it into `scripts/`, which Git ignores.

---

**Note:** This toolkit is a third-party tool and is not affiliated with or endorsed by Electronic Arts or the official Command & Conquer: Tiberium Alliances game.

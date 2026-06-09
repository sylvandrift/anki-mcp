# anki-mcp

A minimal MCP (Model Context Protocol) server that fetches native speaker audio for Japanese words from the NHK-2016 pronunciation database and saves them to your Anki media folder.

## Features

- **`anki_fetch_audio` tool**: Fetch pronunciation audio for any Japanese word
- **High-quality audio source**: Uses the NHK-2016 pronunciation database (real human speakers)
- **Auto-saves to Anki**: Saves directly to your Anki media folder
- **No API keys required**: Completely free, no authentication needed
- **Configurable paths**: Set custom Anki media folder via environment variable

## Setup

### 1. Build the project

```bash
yarn build
```

### 2. Configure Claude Desktop

Edit or create `~/.config/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "anki-mcp": {
      "command": "node",
      "args": ["/Users/blinkem/Projects/Code/anki-mcp/dist/index.js"]
    }
  }
}
```

### 3. (Optional) Set custom Anki path

If your Anki media folder is not at the default Mac location, set an environment variable:

```bash
export ANKI_MEDIA_PATH="/path/to/your/anki/collection.media"
```

Or create a `.env` file in the project root (see `.env.example`).

### 4. Restart Claude Desktop

Close and reopen Claude Desktop. The MCP server will automatically connect.

## Usage

In Claude, you can now use the `anki_fetch_audio` tool:

**Example:**

> "Fetch the audio for the word 猫 (cat) and add it to my Anki media folder"

Claude will:

1. Download the NHK-2016 pronunciation database on first use (cached to `~/.cache/anki-mcp/`)
2. Search the database for a matching audio file
3. Save it to your Anki media folder with a unique filename
4. Return the filename (ready to use as `[sound:filename.mp3]` in your flashcards)

## Development

### Build

```bash
yarn build
```

### Watch mode

```bash
yarn dev
```

### Project structure

```
src/
  index.ts          - Server entry point
  tools/
    lookup.ts       - Audio fetching tool implementation
```

## Audio Source

This tool fetches audio from the **NHK-2016 pronunciation database**, distributed via [Ajatt-Tools](https://github.com/Ajatt-Tools/nhk_2016_pronunciations_index). All audio is provided by real human speakers and is freely available. The database is downloaded on first use and cached locally.

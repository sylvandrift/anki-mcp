import { z } from "zod";
import { promises as fs } from "fs";
import { resolve as pathResolve, dirname } from "path";
import { homedir } from "os";
import { existsSync, createWriteStream } from "fs";
import * as yauzl from "yauzl";
const audioInputSchema = z.object({
    word: z.string().min(1, "Word cannot be empty"),
});
let nhkIndex = null;
function getAnkiMediaPath() {
    const envPath = process.env.ANKI_MEDIA_PATH;
    if (envPath)
        return envPath;
    return pathResolve(homedir(), "Library/Application Support/Anki2/User 1/collection.media");
}
function getCacheDir() {
    return pathResolve(homedir(), ".cache", "anki-mcp");
}
function getNhkJsonPath() {
    return pathResolve(getCacheDir(), "nhk-2016", "NHK-2016_main.json");
}
async function downloadAndExtractNhk() {
    const jsonPath = getNhkJsonPath();
    if (existsSync(jsonPath))
        return;
    console.error("Downloading NHK-2016 audio database...");
    await fs.mkdir(pathResolve(getCacheDir(), "nhk-2016"), { recursive: true });
    const url = "https://github.com/Ajatt-Tools/nhk_2016_pronunciations_index/releases/latest/download/NHK-2016_main.zip";
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Failed to download NHK-2016: ${response.statusText}. Check your internet connection.`);
    }
    const buffer = await response.arrayBuffer();
    const zipPath = pathResolve(getCacheDir(), "nhk-2016.zip");
    await fs.writeFile(zipPath, Buffer.from(buffer));
    console.error("Extracting NHK-2016...");
    await extractZip(zipPath, pathResolve(getCacheDir(), "nhk-2016"));
    await fs.unlink(zipPath);
    console.error("NHK-2016 ready!");
}
function extractZip(zipPath, targetDir) {
    return new Promise((resolve, reject) => {
        yauzl.open(zipPath, { lazyEntries: true }, (err, zipfile) => {
            if (err)
                return reject(err);
            if (!zipfile)
                return reject(new Error("Failed to open zip file"));
            zipfile.readEntry();
            zipfile.on("entry", async (entry) => {
                try {
                    if (entry.fileName.endsWith("/")) {
                        zipfile.readEntry();
                    }
                    else {
                        const filePath = pathResolve(targetDir, entry.fileName);
                        await fs.mkdir(dirname(filePath), { recursive: true });
                        zipfile.openReadStream(entry, (err, stream) => {
                            if (err)
                                return reject(err);
                            if (!stream)
                                return reject(new Error("No stream"));
                            const output = createWriteStream(filePath);
                            stream.pipe(output);
                            output.on("close", () => zipfile.readEntry());
                            output.on("error", reject);
                        });
                    }
                }
                catch (e) {
                    reject(e);
                }
            });
            zipfile.on("end", resolve);
            zipfile.on("error", reject);
        });
    });
}
async function loadNhkIndex() {
    if (nhkIndex)
        return nhkIndex;
    await downloadAndExtractNhk();
    const raw = await fs.readFile(getNhkJsonPath(), "utf8");
    nhkIndex = JSON.parse(raw);
    return nhkIndex;
}
async function fetchAudio(word) {
    const index = await loadNhkIndex();
    const audioFiles = index.headwords[word];
    if (!audioFiles || audioFiles.length === 0)
        return null;
    const sourceFilename = audioFiles[0];
    const url = `${index.meta.media_dir_abs}/${sourceFilename}`;
    const response = await fetch(url);
    if (!response.ok)
        return null;
    return { buffer: Buffer.from(await response.arrayBuffer()), sourceFilename };
}
function generateFilename(word, sourceFilename) {
    const ext = sourceFilename.split(".").pop() ?? "ogg";
    const sanitized = word.replace(/[^\w\-぀-ゟ゠-ヿ一-鿿]/g, "_");
    return `${sanitized}_${Date.now()}.${ext}`;
}
export async function registerAudioTool(server) {
    server.registerTool("anki_fetch_audio", {
        title: "Fetch Audio for Anki",
        description: "Fetch native speaker audio for a Japanese word from the NHK-2016 pronunciation database and save it to the Anki media folder. Accepts both kana and kanji input. Returns the filename for use as [sound:filename.ogg] in flashcards.",
        inputSchema: audioInputSchema,
    }, async ({ word }) => {
        try {
            const result = await fetchAudio(word);
            if (!result) {
                return {
                    content: [
                        {
                            type: "text",
                            text: `Audio not found for "${word}" in NHK-2016 database.`,
                        },
                    ],
                    isError: true,
                };
            }
            const mediaPath = getAnkiMediaPath();
            const filename = generateFilename(word, result.sourceFilename);
            await fs.mkdir(mediaPath, { recursive: true });
            await fs.writeFile(pathResolve(mediaPath, filename), result.buffer);
            return {
                content: [
                    {
                        type: "text",
                        text: `Audio saved successfully.\nFilename: ${filename}\nUse in Anki as: [sound:${filename}]`,
                    },
                ],
            };
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
            return {
                content: [
                    {
                        type: "text",
                        text: `Error fetching audio for "${word}": ${errorMessage}`,
                    },
                ],
                isError: true,
            };
        }
    });
}

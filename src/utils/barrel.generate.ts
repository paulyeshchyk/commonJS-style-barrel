const { nls_ts, translate } = require('../../nls_ts.js');
import * as fs from 'fs/promises';
import * as path from 'path';
import { FolderInfo } from '../model/FolderInfo';
import { Options } from '../model/Options';
import { filteredFolders } from './fs.folder';

export async function generateBarrelContent(folderPath: string, options: Options): Promise<string | null> {

    const barrelName = getBarrelNameOrThrow(options);
    const targetExt = path.extname(barrelName);

    const entries = await fs.readdir(folderPath, { withFileTypes: true });

    const targetFiles = entries
        .filter((e) =>
            e.isFile() &&
            e.name.endsWith(targetExt) &&
            e.name !== barrelName
        )
        .map((e) => path.basename(e.name, targetExt));

    let subfolderNames: string[] = filteredFolders(entries, options);

    if (targetFiles.length === 0 && subfolderNames.length === 0) {
        return null;
    }

    const lines: string[] = [];
    const lineTemplate = options.exportLineTemplate;

    for (const name of targetFiles) {
        lines.push(lineTemplate.replace('{name}', name));
    }

    for (const sub of subfolderNames) {
        lines.push(lineTemplate.replace('{name}', sub));
    }

    const joinedLines = lines.join('\n');
    const content = options.barrelWrapperTemplate.replace('{lines}', joinedLines);

    return content;
}

function getBarrelNameOrThrow(options: Options): string {
    const barrelName = options.barrelName?.trim();

    const isValidFileName = barrelName && /^[a-zA-Z0-9_\-\.]+\.[a-zA-Z0-9]+$/.test(barrelName);

    if (!isValidFileName) {
        throw new Error(translate(nls_ts.barrel.generate.error.incorrectbarrelname, options.barrelName));
    }
    return barrelName;
}

export async function generateBarrelFiles(foldersToProcess: FolderInfo[], options: Options): Promise<number> {
    let processedCount = 0;

    for (const folder of foldersToProcess) {

        const barrelFilePath = path.join(folder.absolutePath, options.barrelName);
        let fileExists = false;
        try {
            await fs.access(barrelFilePath);
            fileExists = true;
        } catch {
            fileExists = false;
        }

        if (fileExists && !options.rewriteBarrel) {
            continue;
        }

        const newContent = await generateBarrelContent(folder.absolutePath, options);
        if (newContent === null) {
            continue;
        }

        await fs.writeFile(barrelFilePath, newContent, 'utf8');
        processedCount++;
    }

    return processedCount;
}
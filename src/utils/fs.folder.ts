const { nls_ts, translate } = require('../../nls_ts.js');
import { Dirent } from 'fs';
import { FolderInfo } from '../model/FolderInfo';
import * as fs from 'fs/promises';
import * as path from 'path';
import { Options } from '../model/Options';

export function filteredFolders(entries: Dirent[], options: Options): string[] {
    let subfolderNames: string[] = [];

    const excluded = (options.excludeFolders || []).map(name => name.trim());

    if (options.includeSubfolders) {
        subfolderNames = entries
            .filter((e) =>
                e.isDirectory() &&
                !excluded.includes(e.name) &&
                !e.name.startsWith('.')
            )
            .map((e) => e.name);
    }
    return subfolderNames;
}

export async function getAllSubDirectories(dirPath: string, options: Options): Promise<string[]> {
    const result: string[] = [];
    const entries = await fs.readdir(dirPath, { withFileTypes: true });

    const excluded = (options.excludeFolders || []).map(name => name.trim());

    for (const entry of entries) {
        if (
            entry.isDirectory() &&
            !excluded.includes(entry.name) && 
            !entry.name.startsWith('.')
        ) {
            const fullPath = path.join(dirPath, entry.name);
            result.push(fullPath);

            const sub = await getAllSubDirectories(fullPath, options);
            result.push(...sub);
        }
    }
    return result;
}

export async function getSubFolders(rootPath: string, options: Options) {
    let foldersToProcess: FolderInfo[] = [];
    if (options.includeSubfolders) {
        const allDirs = await getAllSubDirectories(rootPath, options);
        foldersToProcess = allDirs.map(dir => ({
            absolutePath: dir,
            relativePath: path.relative(rootPath, dir) || '.',
            depth: dir.split(path.sep).length - rootPath.split(path.sep).length
        }));
        if (!foldersToProcess.some(f => f.relativePath === '.')) {
            foldersToProcess.push({
                absolutePath: rootPath,
                relativePath: '.',
                depth: 0
            });
        }
        foldersToProcess.sort((a, b) => b.depth - a.depth);
    } else {
        foldersToProcess = [{
            absolutePath: rootPath,
            relativePath: '.',
            depth: 0
        }];
    }
    return foldersToProcess;
}

export async function getRootPath(targetPath: string | undefined, onError: (message: string) => void): Promise<string | undefined> {

    let rootPath = targetPath;
    if (!rootPath) {
        onError(translate(nls_ts.folder.error.incorrectFolder));
        return;
    }

    rootPath = path.normalize(rootPath);
    try {
        const stat = await fs.stat(rootPath);
        if (!stat.isDirectory()) {
            onError(translate(nls_ts.folder.error.folderIsNotFolder));
            return;
        }
        return rootPath;
    } catch (error) {
        onError(translate(nls_ts.folder.error.accessDenied));
        return;
    }
}

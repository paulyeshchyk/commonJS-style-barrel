const { nls_ts, translate } = require('../nls_ts.js');
import * as vscode from 'vscode';
import * as path from 'path';
import { generateBarrelFiles } from './utils/barrel.generate';
import { getSubFolders } from './utils/fs.folder';
import { getRootPath } from './utils/fs.folder';
import { Options } from './model/Options';
const { initNls } = require('../nls_loader');

const extensionFullName = 'barrel-commonjs-index-creator';
const extensionName = 'barrel-commonjs-index-creator';


export function activate(context: vscode.ExtensionContext) {
    const onError = (message: string): void => {
        vscode.window.showErrorMessage(message);
    };

    const onSuccess = (processedCount: number, rootPath: string, includeSubfolders: boolean): void => {
        const msg = translate(nls_ts.extension.info.completion, processedCount, path.basename(rootPath), includeSubfolders ? translate(nls_ts.extension.info.subfolders) : '');
        vscode.window.showInformationMessage(msg);
    }
    const disposable = vscode.commands.registerCommand(
        'barrelCommonJsIndex.create',
        async (folderUri: vscode.Uri) => {

            const options = await getExtensionOptions();

            await execute(folderUri.fsPath, options, onError, onSuccess);
        }
    );

    let openSettingsDisposable = vscode.commands.registerCommand('barrelCommonJsIndex.openSettings', () => {
        vscode.commands.executeCommand('workbench.action.openSettings', extensionFullName);
    });

    initNls(context);
    
    context.subscriptions.push(openSettingsDisposable);

    context.subscriptions.push(disposable);
}

async function execute(folderPath: string | undefined, options: Options, onError: (msg: string) => void, onSuccess: (processed: number, rootPath: string, includeSubfolders: boolean) => void) {
    try {
        const rootPath = await getRootPath(folderPath, onError);
        if (!rootPath) return;

        let foldersToProcess = await getSubFolders(rootPath, options);

        let processedCount = await generateBarrelFiles(foldersToProcess, options);

        onSuccess(processedCount, rootPath, options.includeSubfolders);
    } catch (err: any) {
        onError(translate(nls_ts.extension.error.general, err.message));
    }
}

function getExtensionOptions(): Options {

    const config = vscode.workspace.getConfiguration(extensionName);

    return {
        includeSubfolders: config.get<boolean>('includeSubfolders', false),
        rewriteBarrel: config.get<boolean>('rewriteBarrel', true),
        barrelName: config.get<string>('barrelName', 'index.js'),
        excludeFolders: config.get<string[]>('excludeFolders', ['node_modules']),
        exportLineTemplate: config.get<string>('exportLineTemplate', "    ...require('./{name}'),"),
        barrelWrapperTemplate: config.get<string>('barrelWrapperTemplate', "module.exports = {\n{lines}\n};\n"),
    };
}

export function deactivate() { }
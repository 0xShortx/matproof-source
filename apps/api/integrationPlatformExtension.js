"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.integrationPlatformExtension = integrationPlatformExtension;
const node_fs_1 = require("node:fs");
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
const PACKAGE_NAME = '@matproof/integration-platform';
function integrationPlatformExtension() {
    return new IntegrationPlatformExtension();
}
class IntegrationPlatformExtension {
    name = 'IntegrationPlatformExtension';
    _packagePath;
    async onBuildStart(context) {
        if (context.target === 'dev') {
            return;
        }
        this._packagePath = this.findPackageRoot(context.workingDir);
        if (!this._packagePath) {
            throw new Error([
                `IntegrationPlatformExtension could not find ${PACKAGE_NAME}.`,
                'Make sure the package is built (run `bun run build` in packages/integration-platform).',
            ].join('\n'));
        }
        context.logger.debug(`Found integration-platform at ${this._packagePath}`);
        const packagePath = this._packagePath;
        const resolvePlugin = {
            name: 'resolve-integration-platform',
            setup(build) {
                build.onResolve({ filter: /^@comp\/integration-platform$/ }, () => {
                    return {
                        path: (0, node_path_1.resolve)(packagePath, 'dist/index.js'),
                    };
                });
                build.onResolve({ filter: /^@comp\/integration-platform\// }, (args) => {
                    const subpath = args.path.replace(`${PACKAGE_NAME}/`, '');
                    return {
                        path: (0, node_path_1.resolve)(packagePath, 'dist', `${subpath}/index.js`),
                    };
                });
            },
        };
        context.registerPlugin(resolvePlugin);
    }
    async onBuildComplete(context, manifest) {
        if (context.target === 'dev') {
            return;
        }
        const packagePath = this._packagePath;
        if (!packagePath) {
            return;
        }
        const packageDistPath = (0, node_path_1.resolve)(packagePath, 'dist');
        const destPath = (0, node_path_1.resolve)(manifest.outputPath, 'node_modules/@matproof/integration-platform');
        const destDistPath = (0, node_path_1.resolve)(destPath, 'dist');
        await (0, promises_1.mkdir)(destDistPath, { recursive: true });
        await (0, promises_1.cp)(packageDistPath, destDistPath, { recursive: true });
        const packageJsonPath = (0, node_path_1.resolve)(packagePath, 'package.json');
        if ((0, node_fs_1.existsSync)(packageJsonPath)) {
            await (0, promises_1.cp)(packageJsonPath, (0, node_path_1.resolve)(destPath, 'package.json'));
        }
        context.logger.log('Copied @matproof/integration-platform to deployment bundle');
    }
    findPackageRoot(workingDir) {
        const candidates = [
            (0, node_path_1.resolve)(workingDir, '../../packages/integration-platform'),
            (0, node_path_1.resolve)(workingDir, '../packages/integration-platform'),
        ];
        for (const candidate of candidates) {
            if ((0, node_fs_1.existsSync)(candidate) &&
                (0, node_fs_1.existsSync)((0, node_path_1.resolve)(candidate, 'dist/index.js'))) {
                return candidate;
            }
        }
        return undefined;
    }
}
//# sourceMappingURL=integrationPlatformExtension.js.map
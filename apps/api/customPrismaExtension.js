"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PrismaExtension = void 0;
exports.prismaExtension = prismaExtension;
const build_1 = require("@trigger.dev/build");
const node_assert_1 = __importDefault(require("node:assert"));
const node_child_process_1 = require("node:child_process");
const node_fs_1 = require("node:fs");
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
function prismaExtension(options = {}) {
    return new PrismaExtension(options);
}
class PrismaExtension {
    options;
    moduleExternals;
    name = 'PrismaExtension';
    _resolvedSchemaPath;
    constructor(options) {
        this.options = options;
        this.moduleExternals = [
            '@prisma/client',
            '@prisma/engines',
            '@matproof/db',
        ];
    }
    externalsForTarget(target) {
        if (target === 'dev') {
            return [];
        }
        return this.moduleExternals;
    }
    async onBuildStart(context) {
        if (context.target === 'dev') {
            return;
        }
        const resolution = this.tryResolveSchemaPath(context);
        if (!resolution.path) {
            context.logger.debug('Prisma schema not found during build start, likely before dependencies are installed.', { searched: resolution.searched });
            return;
        }
        this._resolvedSchemaPath = resolution.path;
        context.logger.debug(`Resolved prisma schema to ${resolution.path}`);
        await this.ensureLocalPrismaClient(context, resolution.path);
    }
    async onBuildComplete(context, manifest) {
        if (context.target === 'dev') {
            return;
        }
        if (!this._resolvedSchemaPath || !(0, node_fs_1.existsSync)(this._resolvedSchemaPath)) {
            const resolution = this.tryResolveSchemaPath(context);
            if (!resolution.path) {
                throw new Error([
                    'PrismaExtension could not find the prisma schema. Make sure @matproof/db is installed',
                    `with version ${this.options.dbPackageVersion || 'latest'} and that its dist files are built.`,
                    'Searched the following locations:',
                    ...resolution.searched.map((candidate) => ` - ${candidate}`),
                ].join('\n'));
            }
            this._resolvedSchemaPath = resolution.path;
        }
        (0, node_assert_1.default)(this._resolvedSchemaPath, 'Resolved schema path is not set');
        const schemaPath = this._resolvedSchemaPath;
        await this.ensureLocalPrismaClient(context, schemaPath);
        context.logger.debug('Looking for @prisma/client in the externals', {
            externals: manifest.externals,
        });
        const prismaExternal = manifest.externals?.find((external) => external.name === '@prisma/client');
        const version = prismaExternal?.version ?? this.options.version;
        if (!version) {
            throw new Error(`PrismaExtension could not determine the version of @prisma/client. It's possible that the @prisma/client was not used in the project. If this isn't the case, please provide a version in the PrismaExtension options.`);
        }
        context.logger.debug(`PrismaExtension is generating the Prisma client for version ${version} from @matproof/db package`);
        const commands = [];
        const env = {};
        const schemaDestinationPath = (0, node_path_1.join)(manifest.outputPath, 'prisma', 'schema.prisma');
        const schemaDestinationDir = (0, node_path_1.dirname)(schemaDestinationPath);
        context.logger.debug(`Copying the prisma schema from ${schemaPath} to ${schemaDestinationPath}`);
        await (0, promises_1.mkdir)(schemaDestinationDir, { recursive: true });
        await (0, promises_1.cp)(schemaPath, schemaDestinationPath);
        commands.push(`${(0, build_1.binaryForRuntime)(manifest.runtime)} node_modules/prisma/build/index.js generate --schema=./prisma/schema.prisma`);
        if (this.options.migrate) {
            context.logger.debug('Migration support not implemented for published package - please handle migrations separately');
        }
        env.DATABASE_URL = manifest.deploy.env?.DATABASE_URL;
        if (this.options.directUrlEnvVarName) {
            env[this.options.directUrlEnvVarName] =
                manifest.deploy.env?.[this.options.directUrlEnvVarName] ??
                    process.env[this.options.directUrlEnvVarName];
            if (!env[this.options.directUrlEnvVarName]) {
                context.logger.warn(`prismaExtension could not resolve the ${this.options.directUrlEnvVarName} environment variable. Make sure you add it to your environment variables or provide it as an environment variable to the deploy CLI command. See our docs for more info: https://trigger.dev/docs/deploy-environment-variables`);
            }
        }
        else {
            env.DIRECT_URL = manifest.deploy.env?.DIRECT_URL;
            env.DIRECT_DATABASE_URL = manifest.deploy.env?.DIRECT_DATABASE_URL;
        }
        if (!env.DATABASE_URL) {
            context.logger.warn('prismaExtension could not resolve the DATABASE_URL environment variable. Make sure you add it to your environment variables. See our docs for more info: https://trigger.dev/docs/deploy-environment-variables');
        }
        context.logger.debug('Adding the prisma layer with the following commands', {
            commands,
            env,
            dependencies: {
                prisma: version,
                '@matproof/db': this.options.dbPackageVersion || 'latest',
            },
        });
        context.addLayer({
            id: 'prisma',
            commands,
            dependencies: {
                prisma: version,
                '@matproof/db': this.options.dbPackageVersion || 'latest',
            },
            build: {
                env,
            },
        });
    }
    async ensureLocalPrismaClient(context, schemaSourcePath) {
        const schemaDir = (0, node_path_1.resolve)(context.workingDir, 'prisma');
        const schemaDestinationPath = (0, node_path_1.resolve)(schemaDir, 'schema.prisma');
        await (0, promises_1.mkdir)(schemaDir, { recursive: true });
        await (0, promises_1.cp)(schemaSourcePath, schemaDestinationPath);
        const clientEntryPoint = (0, node_path_1.resolve)(context.workingDir, 'node_modules/.prisma/client/default.js');
        if ((0, node_fs_1.existsSync)(clientEntryPoint) && !process.env.TRIGGER_PRISMA_FORCE_GENERATE) {
            context.logger.debug('Prisma client already generated locally, skipping regenerate.');
            return;
        }
        const prismaBinary = this.resolvePrismaBinary(context.workingDir);
        if (!prismaBinary) {
            context.logger.debug('Prisma CLI not available yet, skipping local generate until install finishes.');
            return;
        }
        context.logger.log('Prisma client missing. Generating before Trigger indexing.');
        await this.runPrismaGenerate(context, prismaBinary, schemaDestinationPath);
    }
    runPrismaGenerate(context, prismaBinary, schemaPath) {
        return new Promise((resolvePromise, rejectPromise) => {
            const child = (0, node_child_process_1.spawn)(prismaBinary, ['generate', `--schema=${schemaPath}`], {
                cwd: context.workingDir,
                env: {
                    ...process.env,
                    PRISMA_HIDE_UPDATE_MESSAGE: '1',
                },
            });
            child.stdout?.on('data', (data) => {
                context.logger.debug(data.toString().trim());
            });
            child.stderr?.on('data', (data) => {
                context.logger.warn(data.toString().trim());
            });
            child.on('error', (error) => {
                rejectPromise(error);
            });
            child.on('close', (code) => {
                if (code === 0) {
                    resolvePromise();
                }
                else {
                    rejectPromise(new Error(`prisma generate exited with code ${code}`));
                }
            });
        });
    }
    resolvePrismaBinary(workingDir) {
        const binDir = (0, node_path_1.resolve)(workingDir, 'node_modules', '.bin');
        const executable = process.platform === 'win32' ? 'prisma.cmd' : 'prisma';
        const binaryPath = (0, node_path_1.resolve)(binDir, executable);
        if (!(0, node_fs_1.existsSync)(binaryPath)) {
            return undefined;
        }
        return binaryPath;
    }
    tryResolveSchemaPath(context) {
        const candidates = this.buildSchemaCandidates(context);
        const path = candidates.find((candidate) => (0, node_fs_1.existsSync)(candidate));
        return { path, searched: candidates };
    }
    buildSchemaCandidates(context) {
        const candidates = new Set();
        const addNodeModuleCandidates = (start) => {
            if (!start) {
                return;
            }
            let current = start;
            while (true) {
                candidates.add((0, node_path_1.resolve)(current, 'node_modules/@matproof/db/dist/schema.prisma'));
                const parent = (0, node_path_1.dirname)(current);
                if (parent === current) {
                    break;
                }
                current = parent;
            }
        };
        addNodeModuleCandidates(context.workingDir);
        addNodeModuleCandidates(context.workspaceDir);
        candidates.add((0, node_path_1.resolve)(context.workingDir, '../../packages/db/dist/schema.prisma'));
        candidates.add((0, node_path_1.resolve)(context.workingDir, '../packages/db/dist/schema.prisma'));
        return Array.from(candidates);
    }
}
exports.PrismaExtension = PrismaExtension;
//# sourceMappingURL=customPrismaExtension.js.map
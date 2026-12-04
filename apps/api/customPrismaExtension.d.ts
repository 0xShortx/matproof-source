import { BuildContext, BuildExtension, BuildManifest } from '@trigger.dev/build';
export type PrismaExtensionOptions = {
    version?: string;
    migrate?: boolean;
    directUrlEnvVarName?: string;
    dbPackageVersion?: string;
};
export declare function prismaExtension(options?: PrismaExtensionOptions): PrismaExtension;
export declare class PrismaExtension implements BuildExtension {
    private options;
    moduleExternals: string[];
    readonly name = "PrismaExtension";
    private _resolvedSchemaPath?;
    constructor(options: PrismaExtensionOptions);
    externalsForTarget(target: any): string[];
    onBuildStart(context: BuildContext): Promise<void>;
    onBuildComplete(context: BuildContext, manifest: BuildManifest): Promise<void>;
    private ensureLocalPrismaClient;
    private runPrismaGenerate;
    private resolvePrismaBinary;
    private tryResolveSchemaPath;
    private buildSchemaCandidates;
}

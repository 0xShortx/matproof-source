import type { BuildContext, BuildExtension, BuildManifest } from '@trigger.dev/build';
export declare function integrationPlatformExtension(): IntegrationPlatformExtension;
declare class IntegrationPlatformExtension implements BuildExtension {
    readonly name = "IntegrationPlatformExtension";
    private _packagePath;
    onBuildStart(context: BuildContext): Promise<void>;
    onBuildComplete(context: BuildContext, manifest: BuildManifest): Promise<void>;
    private findPackageRoot;
}
export {};

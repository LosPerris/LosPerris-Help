import path from 'path';

export function isCompiledBuild(): boolean {
    return __dirname.includes('dist');
}

/** Project-root `translations/` folder (works from src and dist). */
export function getTranslationsPath(): string {
    return isCompiledBuild()
        ? path.join(__dirname, '../../translations')
        : path.join(__dirname, '../translations');
}

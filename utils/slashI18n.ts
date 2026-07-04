import fs from 'fs';
import path from 'path';
import { esEnLocalizations } from './slashLocales';
import { getTranslationsPath } from './translationsPath';

type LocalePair = { es: string; en: string };
type SlashOptEntry = { $label?: string; label?: LocalePair; description: LocalePair };
type SlashSubEntry = { $label?: string; label?: LocalePair; description: LocalePair; options?: Record<string, SlashOptEntry> };
type SlashCmdEntry = {
    label?: LocalePair;
    description: LocalePair;
    options?: Record<string, SlashOptEntry>;
    subcommands?: Record<string, SlashSubEntry>;
    choices?: Record<string, Record<string, LocalePair>>;
};

const slashCommandsPath = path.join(getTranslationsPath(), 'slashCommands.json');

if (!fs.existsSync(slashCommandsPath)) {
    throw new Error(`[slashI18n] Missing ${slashCommandsPath}`);
}

const raw = JSON.parse(fs.readFileSync(slashCommandsPath, 'utf-8')) as Record<string, SlashCmdEntry | Record<string, LocalePair>>;
const sharedLabels = (raw._shared || {}) as Record<string, LocalePair>;
const commands = Object.fromEntries(
    Object.entries(raw).filter(([k]) => k !== '_shared')
) as Record<string, SlashCmdEntry>;

function resolveLabel(entry: { $label?: string; label?: LocalePair }): LocalePair {
    if (entry.$label) {
        const shared = sharedLabels[entry.$label];
        if (!shared) throw new Error(`slashCommands: unknown shared label "${entry.$label}"`);
        return shared;
    }
    if (entry.label) return entry.label;
    throw new Error('slashCommands: option/subcommand missing label or $label');
}

function locDesc<
    T extends {
        setDescription: (d: string) => T;
        setDescriptionLocalizations: (l: Record<string, string>) => T;
    }
>(part: T, es: string, en: string): T {
    return part.setDescription(en).setDescriptionLocalizations(esEnLocalizations(es, en));
}

function locName<T extends { setNameLocalizations: (l: Record<string, string>) => T }>(
    part: T,
    es: string,
    en: string
): T {
    return part.setNameLocalizations(esEnLocalizations(es, en));
}

function locOpt<O extends {
    setNameLocalizations: (l: Record<string, string>) => O;
    setDescription: (d: string) => O;
    setDescriptionLocalizations: (l: Record<string, string>) => O;
}>(opt: O, nameEs: string, nameEn: string, descEs: string, descEn: string): O {
    return opt
        .setNameLocalizations(esEnLocalizations(nameEs, nameEn))
        .setDescription(descEn)
        .setDescriptionLocalizations(esEnLocalizations(descEs, descEn));
}

export function slashDesc<
    T extends {
        setDescription: (d: string) => T;
        setDescriptionLocalizations: (l: Record<string, string>) => T;
    }
>(part: T, cmdKey: string): T {
    const cmd = commands[cmdKey];
    if (!cmd) throw new Error(`slashCommands: unknown command "${cmdKey}"`);
    let res = locDesc(part, cmd.description.es, cmd.description.en);
    if (cmd.label && typeof (res as any).setNameLocalizations === 'function') {
        res = (res as any).setNameLocalizations(esEnLocalizations(cmd.label.es, cmd.label.en));
    }
    return res;
}

export function slashOpt<O extends {
    setNameLocalizations: (l: Record<string, string>) => O;
    setDescription: (d: string) => O;
    setDescriptionLocalizations: (l: Record<string, string>) => O;
}>(opt: O, cmdKey: string, optKey: string): O {
    const entry = commands[cmdKey]?.options?.[optKey];
    if (!entry) throw new Error(`slashCommands: unknown option "${cmdKey}.${optKey}"`);
    const label = resolveLabel(entry);
    return locOpt(opt, label.es, label.en, entry.description.es, entry.description.en);
}

export function slashSubName<T extends { setNameLocalizations: (l: Record<string, string>) => T }>(
    part: T,
    cmdKey: string,
    subKey: string
): T {
    const sub = commands[cmdKey]?.subcommands?.[subKey];
    if (!sub) throw new Error(`slashCommands: unknown subcommand "${cmdKey}.${subKey}"`);
    const label = resolveLabel(sub);
    return locName(part, label.es, label.en);
}

export function slashSubDesc<T extends {
    setDescription: (d: string) => T;
    setDescriptionLocalizations: (l: Record<string, string>) => T;
}>(part: T, cmdKey: string, subKey: string): T {
    const sub = commands[cmdKey]?.subcommands?.[subKey];
    if (!sub) throw new Error(`slashCommands: unknown subcommand "${cmdKey}.${subKey}"`);
    return locDesc(part, sub.description.es, sub.description.en);
}

export function slashSubOpt<O extends {
    setNameLocalizations: (l: Record<string, string>) => O;
    setDescription: (d: string) => O;
    setDescriptionLocalizations: (l: Record<string, string>) => O;
}>(opt: O, cmdKey: string, subKey: string, optKey: string): O {
    const entry = commands[cmdKey]?.subcommands?.[subKey]?.options?.[optKey];
    if (!entry) throw new Error(`slashCommands: unknown subcommand option "${cmdKey}.${subKey}.${optKey}"`);
    const label = resolveLabel(entry);
    return locOpt(opt, label.es, label.en, entry.description.es, entry.description.en);
}

/** Build localized addChoices() entries from slashCommands.json */
export function slashChoiceEntries(cmdKey: string, optKey: string, values: string[]) {
    const choiceDefs = commands[cmdKey]?.choices?.[optKey];
    if (!choiceDefs) throw new Error(`slashCommands: unknown choices "${cmdKey}.${optKey}"`);

    return values.map((value) => {
        const loc = choiceDefs[value];
        if (!loc) throw new Error(`slashCommands: unknown choice "${cmdKey}.${optKey}.${value}"`);
        return {
            name: loc.en,
            value,
            name_localizations: esEnLocalizations(loc.es, loc.en)
        };
    });
}

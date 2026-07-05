import { DashboardServer } from '../dashboard_server';
import net from 'net';

export interface DashboardCommand {
    name: string;
    execute(server: DashboardServer, args: string[], socket: net.Socket): void;
}
import { pingCommand } from './ping';
import { statsCommand } from './stats';
import { evalCommand } from './eval';
import { clearCommand } from './clear';
import { maintenanceCommand } from './maintenance';
import { embedCommand } from './embed';
import { restartCommand } from './restart';
import { treeCommand } from './tree';
import { cacheCommand } from './cache';
import { setstatusCommand } from './setstatus';
import { stopCommand } from './stop';
import { inviteCommand } from './invite';
import { dmCommand } from './dm';
import { guildsCommand } from './guilds';
import { banCommand } from './ban';
import { broadcastCommand } from './broadcast';
import { leaveCommand } from './leave';
import { sendCommand } from './send';
import { serverinfoCommand } from './serverinfo';

export const allCommands: DashboardCommand[] = [
    pingCommand,
    statsCommand,
    evalCommand,
    clearCommand,
    maintenanceCommand,
    embedCommand,
    restartCommand,
    treeCommand,
    cacheCommand,
    setstatusCommand,
    stopCommand,
    inviteCommand,
    dmCommand,
    guildsCommand,
    banCommand,
    broadcastCommand,
    leaveCommand,
    sendCommand,
    serverinfoCommand
];

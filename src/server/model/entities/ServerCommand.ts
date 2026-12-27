import Column from "@entity-access/entity-access/dist/decorators/Column.js";
import { RelateTo } from "@entity-access/entity-access/dist/decorators/Relate.js";
import Table from "@entity-access/entity-access/dist/decorators/Table.js";
import ServerMetric from "./ServerMetric.js";

const statusTypes = [ "started", "failed", "completed" ] as const;
export type statusType = typeof statusTypes[number];

const commandTypes = [
    "restart-server",
    "restart-container",
    "stop-container",
    "start-container",
    "update-container",
    "inspect-container"
] as const;
export type commandType = typeof commandTypes[number];

@Table("ServerCommands")
export default class ServerCommand {

    @Column({ dataType: "BigInt", key: true, generated: "identity"})
    commandID: number;

    @Column({ dataType: "BigInt"})
    metricGroupID: number;

    @Column({ dataType: "Char", length: 400})
    @RelateTo(ServerMetric, {
        property: (x) => x.server,
        inverseProperty: (x) => x.serverCommands
    })
    serverID: string;

    @Column({ dataType: "Char", length: 200, nullable: true})
    containerID: string;

    @Column({ dataType: "Char", length: 50, enum: commandTypes})
    type: commandType;

    @Column({ dataType: "Char", nullable: true})
    command: string;

    @Column({ dataType: "Char", nullable: true})
    output: string;

    @Column({ dataType: "Char", length: 50, default: () => "started"})
    status: statusType;

    server: ServerMetric;

}
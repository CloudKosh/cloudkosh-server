import { hash } from "node:crypto";

export const ChannelNames = {

    log({ metricGroupID, serverID = void 0, container = void 0 }) {
        let name = metricGroupID;
        if(serverID) {
            name += `:${serverID}`;
        }
        if(container) {
            name += `:${container}`;
        }
        return `logs-${hash("sha256", name, "base64url")}`;
    },

    stats({ metricGroupID, serverID = void 0, containerID = void 0}) {
        let name = metricGroupID;
        if(serverID) {
            name += `:${serverID}`;
        }
        if(containerID) {
            name += `:${containerID}`;
        }
        return `stats-${hash("sha256", name, "base64url")}`;
    },

    command({ metricGroupID, serverID = void 0, containerID = void 0}) {
        let name = metricGroupID;
        if(serverID) {
            name += `:${serverID}`;
        }
        if(containerID) {
            name += `:${containerID}`;
        }
        return `cmd-${hash("sha256", name, "base64url")}`;
    },
    

};
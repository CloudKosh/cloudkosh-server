export const ChannelNames = {

    log({ metricGroupID, serverID = void 0, containerID = void 0 }) {
        let name = `logs-${metricGroupID}`;
        if(serverID) {
            name += `-${serverID}`;
        }
        if(containerID) {
            name += `-${containerID}`;
        }
        return name;
    },

    stats({ metricGroupID, serverID = void 0, containerID = void 0}) {
        let name = `stats-${metricGroupID}`;
        if(serverID) {
            name += `-${serverID}`;
        }
        if(containerID) {
            name += `-${containerID}`;
        }
        return name;
    },

    command({ metricGroupID, serverID = void 0, containerID = void 0}) {
        let name = `cmd-${metricGroupID}`;
        if(serverID) {
            name += `-${serverID}`;
        }
        if(containerID) {
            name += `-${containerID}`;
        }
        return name;
    },
    

};